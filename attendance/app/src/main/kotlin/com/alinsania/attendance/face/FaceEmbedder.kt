package com.alinsania.attendance.face

import android.content.Context
import android.graphics.Bitmap
import com.alinsania.attendance.core.FaceVector
import org.tensorflow.lite.Interpreter
import java.io.FileInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.channels.FileChannel

/** Turns a cropped face picture into face numbers. */
interface FaceEmbedder {
    /** False when the model file is not in the app. */
    val available: Boolean

    /** [face] is a tight crop of one face. */
    fun embed(face: Bitmap): FaceVector?
}

/**
 * A MobileFaceNet-style model (112 x 112 colour picture in, a list of numbers out), read from
 * `assets/mobilefacenet.tflite`. The file is not part of the repository: add a model whose
 * licence allows your use (see attendance/README.md).
 */
class TfliteFaceEmbedder(context: Context, assetName: String = "mobilefacenet.tflite") : FaceEmbedder {
    private val interpreter: Interpreter? = runCatching {
        val fd = context.assets.openFd(assetName)
        val buffer = FileInputStream(fd.fileDescriptor).channel.map(FileChannel.MapMode.READ_ONLY, fd.startOffset, fd.declaredLength)
        Interpreter(buffer, Interpreter.Options().setNumThreads(2))
    }.getOrNull()

    private val inputSize: Int = interpreter?.getInputTensor(0)?.shape()?.getOrNull(1) ?: 112
    private val outputSize: Int = interpreter?.getOutputTensor(0)?.shape()?.lastOrNull() ?: 0

    override val available: Boolean get() = interpreter != null && outputSize > 0

    @Synchronized
    override fun embed(face: Bitmap): FaceVector? {
        val it = interpreter ?: return null
        val scaled = Bitmap.createScaledBitmap(face, inputSize, inputSize, true)
        val input = ByteBuffer.allocateDirect(4 * inputSize * inputSize * 3).order(ByteOrder.nativeOrder())
        val pixels = IntArray(inputSize * inputSize)
        scaled.getPixels(pixels, 0, inputSize, 0, 0, inputSize, inputSize)
        for (p in pixels) {
            input.putFloat((((p shr 16) and 0xFF) - 127.5f) / 128f)
            input.putFloat((((p shr 8) and 0xFF) - 127.5f) / 128f)
            input.putFloat(((p and 0xFF) - 127.5f) / 128f)
        }
        input.rewind()
        val out = Array(1) { FloatArray(outputSize) }
        it.run(input, out)
        return FaceVector.of(out[0])
    }
}

/** Used when no model is installed. */
object NoFaceEmbedder : FaceEmbedder {
    override val available = false
    override fun embed(face: Bitmap): FaceVector? = null
}
