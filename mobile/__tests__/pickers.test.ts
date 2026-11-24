import { Alert, Linking } from 'react-native';
const mockCam = jest.fn(); const mockAskCam = jest.fn(); const mockShoot = jest.fn(); const mockLib = jest.fn(); const mockDoc = jest.fn();
jest.mock('expo-image-picker', () => ({ getCameraPermissionsAsync: () => mockCam(), requestCameraPermissionsAsync: () => mockAskCam(), launchCameraAsync: (o: unknown) => mockShoot(o), launchImageLibraryAsync: () => mockLib(), CameraType: { front: 'front' } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: () => mockDoc() }));
const mockToast = jest.fn();
jest.mock('../src/ui/toast', () => ({ toast: (m: string) => mockToast(m) }));
import { pickDocument, pickImage, shootImage } from '../src/ui/pickers';   // eslint-disable-line import/first
import { setLang } from '../src/i18n';   // eslint-disable-line import/first

beforeEach(() => { jest.clearAllMocks(); setLang('en'); });

describe('safe pickers', () => {
  it('camera switched off: says so and offers the phone Settings, no camera opens', async () => {
    mockCam.mockResolvedValue({ granted: false, canAskAgain: false });
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => { b?.find((x) => x.text === 'Open Settings')?.onPress?.(); });
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    expect(await shootImage()).toBeNull();
    expect(mockShoot).not.toHaveBeenCalled();
    expect(alert.mock.calls[0][0]).toMatch(/camera is switched off/i);
    expect(settings).toHaveBeenCalled();
  });
  it('asks for the camera the first time, then opens it (front camera for the face photo)', async () => {
    mockCam.mockResolvedValue({ granted: false, canAskAgain: true }); mockAskCam.mockResolvedValue({ granted: true });
    mockShoot.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.jpg', width: 10, height: 20 }] });
    expect(await shootImage({ front: true })).toEqual({ uri: 'file:///a.jpg', width: 10, height: 20 });
    expect(mockShoot.mock.calls[0][0]).toMatchObject({ cameraType: 'front' });
  });
  it('cancel gives null without a message; a picker error shows a message instead of failing silently', async () => {
    mockLib.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickImage()).toBeNull(); expect(mockToast).not.toHaveBeenCalled();
    mockDoc.mockRejectedValue(new Error('Different document picking in progress'));
    expect(await pickDocument('application/pdf')).toBeNull(); expect(mockToast).toHaveBeenCalledWith('The file could not be opened. Please try again.');
  });
  it('a second tap while a picker is open does nothing (iOS refuses two at once)', async () => {
    let done: (v: unknown) => void = () => undefined;
    mockDoc.mockReturnValue(new Promise((r) => { done = r; }));
    const a = pickDocument('*/*'); const b = await pickDocument('*/*');
    expect(b).toBeNull(); expect(mockDoc).toHaveBeenCalledTimes(1);
    done({ canceled: false, assets: [{ uri: 'file:///f.pdf', name: 'f.pdf', mimeType: 'application/pdf' }] });
    expect(await a).toMatchObject({ name: 'f.pdf' });
  });
});
