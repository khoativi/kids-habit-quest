/**
 * Web Audio API Sound Effects & Canvas Image Compression
 */

const SoundFX = (() => {
  let ctx = null;

  function getContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, startTime, duration, type = 'sine', volume = 0.25) {
    const audioCtx = getContext();
    if (!audioCtx) return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  return {
    // Crisp "Ting!" for button taps
    ting() {
      const audioCtx = getContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      playTone(880, now, 0.12, 'sine', 0.2);
      playTone(1318.5, now + 0.05, 0.18, 'triangle', 0.15);
    },

    // Happy ascending chime when submitting photo or approving
    success() {
      const audioCtx = getContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, i) => {
        playTone(freq, now + i * 0.08, 0.25, 'triangle', 0.22);
      });
    },

    // Big fanfare when opening the Treasure Chest
    fanfare() {
      const audioCtx = getContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const melody = [
        { f: 523.25, t: 0, d: 0.15 },
        { f: 659.25, t: 0.12, d: 0.15 },
        { f: 783.99, t: 0.24, d: 0.15 },
        { f: 1046.5, t: 0.36, d: 0.45 },
        { f: 783.99, t: 0.55, d: 0.15 },
        { f: 1046.5, t: 0.7, d: 0.6 },
      ];
      melody.forEach((n) => {
        playTone(n.f, now + n.t, n.d, 'triangle', 0.25);
        playTone(n.f * 0.5, now + n.t, n.d, 'sine', 0.12);
      });
    },

    // Gentle boop for error/reject
    boop() {
      const audioCtx = getContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      playTone(300, now, 0.15, 'sine', 0.2);
      playTone(220, now + 0.12, 0.22, 'sine', 0.2);
    },
  };
})();

/**
 * Compress an image File/Blob using HTML5 Canvas
 * Uses URL.createObjectURL instead of FileReader.readAsDataURL to avoid
 * blocking the main thread / white-screen lag on large 5-8MB camera photos.
 * - maxWidth: 480px (maintains aspect ratio)
 * - format: image/jpeg, quality: 0.65 (~30KB-50KB)
 * Returns a Base64 Data URL string
 */
function compressImage(file, maxWidth = 480, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File không phải là hình ảnh hợp lệ'));
    };

    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.src = objectUrl;
  });
}

/**
 * Capture current frame directly from a live <video> element onto Canvas
 * Instantaneous (0ms delay, no file decoding overhead)
 */
function captureVideoFrame(videoEl, maxWidth = 480, quality = 0.72, mirror = false) {
  let width = videoEl.videoWidth || videoEl.clientWidth || 640;
  let height = videoEl.videoHeight || videoEl.clientHeight || 480;

  if (width <= 0 || height <= 0) {
    width = 480;
    height = 480;
  }

  if (width > maxWidth) {
    height = Math.max(1, Math.round((height * maxWidth) / width));
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoEl, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

window.SoundFX = SoundFX;
window.compressImage = compressImage;
window.captureVideoFrame = captureVideoFrame;
