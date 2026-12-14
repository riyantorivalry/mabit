import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import CenteredDialog from '../CenteredDialog';

export default function PhotoCamera({
  selfie,
  onCapture,
  onClose,
  onChooseGallery,
}: {
  selfie: boolean;
  onCapture: (file: File) => void;
  onClose: () => void;
  onChooseGallery: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [captureError, setCaptureError] = useState('');
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let closed = false;
    let stream: MediaStream | undefined;
    const stop = () => {
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    };

    const open = async () => {
      if (closed) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Kamera belum bisa dibuka. Pilih foto dari galeri atau buka tautan resmi dari panitia.',
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: selfie ? 'user' : 'environment' } },
        });
        if (closed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
      } catch (error) {
        if (closed) return;
        stop();
        setCameraError(
          error instanceof DOMException && error.name === 'NotAllowedError'
            ? 'Akses kamera belum diizinkan. Cek izin kamera di browser atau pilih foto dari galeri.'
            : 'Kamera belum bisa dibuka. Coba lagi atau pilih foto dari galeri.',
        );
      }
    };
    // Let React clean up a discarded mount before requesting camera access.
    void Promise.resolve().then(open);
    return () => {
      closed = true;
      stop();
    };
  }, [selfie]);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight || capturing) return;
    setCapturing(true);
    setCaptureError('');
    const fail = () => {
      setCapturing(false);
      setCaptureError('Foto belum berhasil diambil. Coba sekali lagi, ya.');
    };
    try {
      const scale = Math.min(
        1,
        1200 / Math.max(video.videoWidth, video.videoHeight),
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) {
        fail();
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (videoRef.current !== video) return;
          if (blob) {
            onCapture(
              new File([blob], 'foto-kamera.jpg', { type: 'image/jpeg' }),
            );
          } else {
            fail();
          }
        },
        'image/jpeg',
        0.92,
      );
    } catch {
      fail();
    }
  };

  return (
    <CenteredDialog
      title={selfie ? 'Ambil selfie' : 'Ambil foto'}
      onClose={onClose}
    >
      <div className="photo-camera">
        <video
          ref={videoRef}
          muted
          playsInline
          className={selfie ? 'photo-camera-selfie' : undefined}
          aria-label="Tampilan kamera langsung"
          onCanPlay={() => setReady(true)}
          hidden={Boolean(cameraError)}
        />
        {!ready && !cameraError && <p role="status">Membuka kamera…</p>}
        {(cameraError || captureError) && (
          <p className="alert" role="alert">
            {cameraError || captureError}
          </p>
        )}
        <div className="photo-camera-actions">
          <button type="button" className="secondary" onClick={onClose}>
            Batal
          </button>
          {cameraError ? (
            <button type="button" className="primary" onClick={onChooseGallery}>
              Pilih dari galeri
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={!ready || capturing}
              onClick={takePhoto}
            >
              <Camera size={18} aria-hidden="true" />
              {capturing ? 'Menyiapkan foto…' : 'Ambil foto'}
            </button>
          )}
        </div>
      </div>
    </CenteredDialog>
  );
}
