/* ==========================================================================
   QuickBill Pro — Utility Functions (Currency, Indian Words, Digital Stamp, QR)
   ========================================================================== */

const QuickBillUtils = (() => {
  /**
   * Format number as Indian Rupee string (e.g. ₹1,24,500.00)
   */
  function formatCurrency(val, includeSymbol = true) {
    const num = Number(val) || 0;
    const formatted = num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return includeSymbol ? `₹${formatted}` : formatted;
  }

  /**
   * Convert a number to Indian Currency Words (Lakhs / Crores)
   */
  function numberToIndianWords(amount) {
    const num = Number(amount);
    if (isNaN(num) || num < 0) return 'Zero Rupees Only';
    if (num === 0) return 'Zero Rupees Only';

    const ones = [
      '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
      'Seventeen', 'Eighteen', 'Nineteen'
    ];
    const tens = [
      '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
    ];

    function twoDigitsToWords(n) {
      if (n === 0) return '';
      if (n < 20) return ones[n];
      const t = Math.floor(n / 10);
      const o = n % 10;
      return tens[t] + (o ? ' ' + ones[o] : '');
    }

    function convertInt(n) {
      if (n === 0) return '';
      let out = '';

      const crore = Math.floor(n / 10000000);
      n %= 10000000;
      const lakh = Math.floor(n / 100000);
      n %= 100000;
      const thousand = Math.floor(n / 1000);
      n %= 1000;
      const hundred = Math.floor(n / 100);
      const rest = n % 100;

      if (crore > 0) out += convertInt(crore) + ' Crore ';
      if (lakh > 0) out += twoDigitsToWords(lakh) + ' Lakh ';
      if (thousand > 0) out += twoDigitsToWords(thousand) + ' Thousand ';
      if (hundred > 0) out += ones[hundred] + ' Hundred ';
      if (rest > 0) {
        if (out !== '') out += 'and ';
        out += twoDigitsToWords(rest);
      }
      return out.trim();
    }

    const rupees = Math.floor(num);
    const paise = Math.round((num - rupees) * 100);

    let result = rupees > 0 ? `Rupees ${convertInt(rupees)}` : 'Rupees Zero';
    if (paise > 0) {
      result += ` and ${twoDigitsToWords(paise)} Paise`;
    }
    return `${result} Only`;
  }

  /**
   * Escape XML/HTML special characters for safe SVG & HTML rendering
   */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Generate a realistic SVG Official Rubber Stamp + Signature
   */
  function generateDigitalStampSVG(opts = {}) {
    const shape = opts.shape || 'round';
    const color = opts.color || '#1d4ed8';
    const topText = escapeHtml((opts.topText || opts.shopName || 'MY BUSINESS SHOP').toUpperCase());
    const centerText = escapeHtml((opts.centerText || 'AUTHORISED').toUpperCase());
    const bottomText = escapeHtml((opts.bottomText || 'PROPRIETOR').toUpperCase());
    const signText = escapeHtml(opts.signText || '');

    if (shape === 'rect') {
      return `
        <svg viewBox="0 0 230 110" xmlns="http://www.w3.org/2000/svg" style="transform: rotate(-3deg);">
          <rect x="5" y="5" width="220" height="100" rx="6" fill="none" stroke="${color}" stroke-width="3.2" stroke-opacity="0.88"/>
          <rect x="10" y="10" width="210" height="90" rx="4" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="4,2" stroke-opacity="0.75"/>
          <text x="115" y="30" text-anchor="middle" fill="${color}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="12.5" letter-spacing="1" opacity="0.92">
            FOR ${topText.slice(0, 24)}
          </text>
          ${signText ? `
            <text x="115" y="64" text-anchor="middle" fill="#0f172a" font-family="'Playfair Display', Georgia, cursive, serif" font-style="italic" font-weight="700" font-size="24" opacity="0.9">
              ${signText}
            </text>
          ` : `
            <path d="M65 62 C82 42, 95 70, 115 52 C130 39, 140 65, 168 48" stroke="${color}" stroke-width="2.2" fill="none" opacity="0.85" stroke-linecap="round"/>
          `}
          <line x1="25" y1="76" x2="205" y2="76" stroke="${color}" stroke-width="1" stroke-opacity="0.6"/>
          <text x="115" y="92" text-anchor="middle" fill="${color}" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="11" letter-spacing="1.8" opacity="0.9">
            ${bottomText} • ${centerText}
          </text>
        </svg>
      `;
    }

    // Default Circular Official Seal with Curved Text Paths
    const uid = Math.random().toString(36).substring(2, 7);
    return `
      <svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" style="transform: rotate(-6deg);">
        <defs>
          <path id="topArc_${uid}" d="M 24,80 A 56,56 0 1,1 136,80" />
          <path id="botArc_${uid}" d="M 136,80 A 56,56 0 1,1 24,80" />
        </defs>
        <circle cx="80" cy="80" r="72" fill="none" stroke="${color}" stroke-width="3.5" stroke-opacity="0.86"/>
        <circle cx="80" cy="80" r="67" fill="none" stroke="${color}" stroke-width="1.2" stroke-opacity="0.75"/>
        <circle cx="80" cy="80" r="44" fill="none" stroke="${color}" stroke-width="1.6" stroke-dasharray="3,2" stroke-opacity="0.8"/>

        <text fill="${color}" font-family="Inter, Arial, sans-serif" font-size="10.5" font-weight="800" letter-spacing="1.4" opacity="0.92">
          <textPath href="#topArc_${uid}" startOffset="50%" text-anchor="middle">
            ★ ${topText.slice(0, 22)} ★
          </textPath>
        </text>

        <text fill="${color}" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="700" letter-spacing="1.8" opacity="0.92">
          <textPath href="#botArc_${uid}" startOffset="50%" text-anchor="middle">
            • ${bottomText.slice(0, 18)} •
          </textPath>
        </text>

        <rect x="34" y="68" width="92" height="24" rx="3" fill="#ffffff" fill-opacity="0.9" stroke="${color}" stroke-width="1.5" stroke-opacity="0.85"/>
        <text x="80" y="84" text-anchor="middle" fill="${color}" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="10.5" letter-spacing="1.2">
          ${centerText.slice(0, 13)}
        </text>

        ${signText ? `
          <text x="80" y="64" text-anchor="middle" fill="#0f172a" font-family="'Playfair Display', Georgia, serif" font-style="italic" font-weight="700" font-size="20" opacity="0.92">
            ${signText}
          </text>
        ` : ''}
      </svg>
    `;
  }

  /**
   * Compress an uploaded image File into a crisp, lightweight Data URL
   */
  function compressImageFile(file, maxWidth = 360, maxHeight = 360) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No file selected'));
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          const ratio = Math.min(maxWidth / width, maxHeight / height, 1);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/png', 0.9));
        };
        img.onerror = () => reject(new Error('Invalid image file'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Decode a UPI QR code from an uploaded image/screenshot File
   * Uses native BarcodeDetector (if available) + jsQR multi-scale fallback
   */
  function decodeUpiQrFromImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('No QR image selected'));
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = async () => {
          try {
            let decodedText = null;

            // 1. Try native browser BarcodeDetector API first if available
            if ('BarcodeDetector' in window) {
              try {
                const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
                const barcodes = await detector.detect(img);
                if (barcodes && barcodes.length > 0) {
                  decodedText = barcodes[0].rawValue;
                }
              } catch {}
            }

            // 2. Fallback to jsQR across multiple scales & center crop (great for phone screenshots)
            if (!decodedText && window.jsQR) {
              const tryScanCanvas = (sx, sy, sw, sh, targetSize) => {
                const scale = Math.min(targetSize / sw, targetSize / sh, 2);
                const w = Math.max(1, Math.round(sw * scale));
                const h = Math.max(1, Math.round(sh * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
                const imgData = ctx.getImageData(0, 0, w, h);
                const code = window.jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
                return code ? code.data : null;
              };

              const W = img.width;
              const H = img.height;
              decodedText =
                tryScanCanvas(0, 0, W, H, 900) ||
                tryScanCanvas(0, 0, W, H, 1400) ||
                tryScanCanvas(0, 0, W, H, 500) ||
                // Center crop for tall mobile screenshots (PhonePe / GPay / Paytm full screen)
                tryScanCanvas(W * 0.08, H * 0.15, W * 0.84, H * 0.65, 900) ||
                tryScanCanvas(W * 0.12, H * 0.22, W * 0.76, H * 0.52, 800);
            }

            if (!decodedText) {
              return reject(
                new Error('Could not detect a QR code in that image. Please crop closer to the QR square or enter your UPI ID.')
              );
            }

            // Parse UPI URI if it starts with upi:// or contains pa=
            const clean = decodedText.trim();
            let upiId = '';
            let payeeName = '';
            let merchantCode = '';

            if (clean.toLowerCase().startsWith('upi://') || clean.includes('pa=')) {
              const qIndex = clean.indexOf('?');
              const queryString = qIndex >= 0 ? clean.slice(qIndex + 1) : clean;
              const params = new URLSearchParams(queryString);
              upiId = params.get('pa') || '';
              payeeName = params.get('pn') || '';
              merchantCode = params.get('mc') || '';
            } else if (clean.includes('@')) {
              upiId = clean;
            }

            if (!upiId) {
              return reject(new Error('Scanned QR is not a valid UPI Payment QR code.'));
            }

            resolve({
              rawText: clean,
              upiId: upiId.trim(),
              payeeName: payeeName.trim(),
              merchantCode: merchantCode.trim(),
            });
          } catch (err) {
            reject(err);
          }
        };
        img.onerror = () => reject(new Error('Invalid image file'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Build standard UPI payment string for QR codes with EXACT bill amount locked in.
   * Keeps literal '@' in VPA (e.g. merchant@upi) for 100% compatibility across PhonePe, GPay, Paytm, BHIM.
   */
  function buildUpiUri(upiId, payeeName, amount, billNumber, merchantCode = '') {
    if (!upiId || !upiId.trim()) return '';
    const cleanVpa = upiId.trim().replace(/\s+/g, '');
    const pn = encodeURIComponent((payeeName || 'Demo Merchant').trim());
    const numAmount = Number(amount) || 0;
    const am = numAmount > 0 ? numAmount.toFixed(2) : '';
    const tn = encodeURIComponent(`Bill ${billNumber || ''}`.trim());

    let uri = `upi://pay?pa=${cleanVpa}&pn=${pn}`;
    if (merchantCode) uri += `&mc=${encodeURIComponent(merchantCode)}`;
    if (am) uri += `&am=${am}`;
    uri += `&cu=INR`;
    if (tn) uri += `&tn=${tn}`;
    return uri;
  }

  /**
   * Format YYYY-MM-DD to DD-MM-YYYY for Indian bills
   */
  function formatDateIN(dateStr) {
    if (!dateStr) return '';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }

  /**
   * Show non-intrusive toast message
   */
  function showToast(msg, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  return {
    formatCurrency,
    numberToIndianWords,
    escapeHtml,
    generateDigitalStampSVG,
    compressImageFile,
    decodeUpiQrFromImageFile,
    buildUpiUri,
    formatDateIN,
    showToast,
  };
})();
