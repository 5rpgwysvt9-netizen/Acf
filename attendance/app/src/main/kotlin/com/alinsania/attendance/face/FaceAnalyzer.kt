package com.alinsania.attendance.face

import android.graphics.Bitmap
import android.graphics.Matrix
import android.graphics.Rect
import android.os.SystemClock
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import com.alinsania.attendance.core.FaceObservation
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.face.FaceDetection
import com.google.mlkit.vision.face.FaceDetectorOptions

/**
 * Finds the largest face in each camera frame (ML Kit, on the device) and hands it to [check].
 * The picture is cropped only when the check asks for it, and nothing is saved.
 */
class FaceAnalyzer(private val check: FaceCheck) : ImageAnalysis.Analyzer {
    private val detector = FaceDetection.getClient(
        FaceDetectorOptions.Builder()
            .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
            .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_ALL)
            .setMinFaceSize(0.3f)
            .build(),
    )

    @androidx.annotation.OptIn(androidx.camera.core.ExperimentalGetImage::class)
    override fun analyze(image: ImageProxy) {
        val media = image.image
        if (media == null) {
            image.close()
            return
        }
        val input = InputImage.fromMediaImage(media, image.imageInfo.rotationDegrees)
        detector.process(input)
            .addOnSuccessListener { faces ->
                val face = faces.maxByOrNull { it.boundingBox.width() * it.boundingBox.height() }
                if (face == null) {
                    check.onFrame(null)
                } else {
                    val obs = FaceObservation(
                        leftEyeOpen = face.leftEyeOpenProbability,
                        rightEyeOpen = face.rightEyeOpenProbability,
                        yawDeg = face.headEulerAngleY,
                        atMs = SystemClock.elapsedRealtime(),
                    )
                    val crop = if (check.wantsCrop) crop(image, face.boundingBox) else null
                    check.onFrame(FaceFrame(obs, crop))
                }
            }
            .addOnCompleteListener { image.close() }
    }

    private fun crop(image: ImageProxy, box: Rect): Bitmap? = runCatching {
        val upright = image.toBitmap().let {
            val rotation = image.imageInfo.rotationDegrees
            if (rotation == 0) it else Bitmap.createBitmap(it, 0, 0, it.width, it.height, Matrix().apply { postRotate(rotation.toFloat()) }, true)
        }
        // A little margin around the box, kept inside the picture.
        val m = (box.width() * 0.1f).toInt()
        val left = (box.left - m).coerceIn(0, upright.width - 1)
        val top = (box.top - m).coerceIn(0, upright.height - 1)
        val w = (box.width() + 2 * m).coerceAtMost(upright.width - left)
        val h = (box.height() + 2 * m).coerceAtMost(upright.height - top)
        if (w < 40 || h < 40) null else Bitmap.createBitmap(upright, left, top, w, h)
    }.getOrNull()
}
