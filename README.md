# સોલાર ડોક્યુમેન્ટ PDF મેકર (Solar Document PDF Maker)

A simple, mobile-friendly, 100% client-side web tool built for **Solar Rooftop / Society Solar** document collection. Anyone (including non-technical users on a mobile phone) can enter a **Flat Number** and upload or type all 6 required details in **any format (Image, PDF, DOC, DOCX, TXT, or plain Text)** to generate **one clean, high-quality A4 PDF**.

- **Live App (GitHub Pages)**: https://gopalvaghasiya.github.io/solar-document-pdf/
- **Repository**: https://github.com/gopalvaghasiya/solar-document-pdf

---

## 3 સરળ સ્ટેપ્સ (How to Use)

1. **ફ્લેટ નંબર (Flat Number) લખો** — દા.ત. `A-101` અથવા `304`.
   - ફાઈનલ PDF નું નામ આપમેળે `Flat_A-101_Solar_Documents.pdf` બનશે અને PDF ની અંદર દરેક જગ્યાએ ફ્લેટ નંબર દેખાશે.
2. **6 જરૂરી વિગતો ઉમેરો** *(ફોટો, PDF, Word ફાઈલ અથવા લખાણ — ગમે તે મૂકી શકો છો)*:
   1. **લાઈટ બિલ (Light Bill)** — Image, PDF, DOC/DOCX, or Text
   2. **પાન કાર્ડ (PAN Card)** — Image, PDF, DOC/DOCX, or Text
   3. **આધાર કાર્ડ (Aadhaar Card)** — Image (Front/Back), e-Aadhaar PDF (supports password unlock), DOC/DOCX, or Text
   4. **કેન્સલ ચેક (Cancelled Cheque)** — Image, PDF, DOC/DOCX, or Text
   5. **ઈમેલ આઈડી (Email ID)** — Text (plus optional file attachment)
   6. **મોબાઈલ નંબર (Mobile Number)** — Text (plus optional file attachment)
   - *(વૈકલ્પિક)* વધારાના કોઈ ડોક્યુમેન્ટ ઉમેરવા માટે **"+ બીજું ડોક્યુમેન્ટ ઉમેરો"** વાપરી શકો છો.
3. **"ફાઈનલ PDF બનાવો"** પર ક્લિક કરી **PDF Download** કરો.

---

## Key Features

- **100% Privacy & Client-Side**: All images, PDFs, Word documents, and text are processed directly inside your browser—nothing is ever uploaded to any server.
- **Mobile-Responsive & Non-Technical Friendly**: Large touch buttons, clear Gujarati + English labels, 3-step guide, and collapsible Advanced Settings.
- **Flat Number Branding in Output**: Automatically names the PDF using the Flat Number (`Flat_<FlatNo>_Solar_Documents.pdf`) and prints the Flat Number prominently on Page 1 (Cover Summary) and page headers.
- **High-Quality PDF Generation**:
  - **Images (`JPG`, `PNG`, `WEBP`, `BMP`, `GIF`)**: EXIF auto-orientation, 90° rotate button, auto Portrait/Landscape A4 sizing (so wide Cancelled Cheques and PAN Cards stay sharp and legible).
  - **PDFs (`PDF`)**: Lossless vector merging via `pdf-lib`, plus inline password unlock and high-DPI rendering via `pdf.js` for encrypted PDFs (such as e-Aadhaar).
  - **Word & Text (`DOC`, `DOCX`, `TXT`, Text)**: Cleanly paginated into crisp A4 pages with full Gujarati Unicode support.
  - **Summary Cover Page (Page 1)**: Shows Flat Number, Email ID, Mobile Number, and an exact page-number index of all attached documents.

---

## Project Structure

```text
.
├── index.html                  # Main mobile-responsive web app
├── .nojekyll                   # Disables Jekyll processing on GitHub Pages
├── README.md                   # Project documentation
└── assets/
    ├── css/
    │   └── styles.css          # Solar-themed responsive stylesheet
    ├── js/
    │   ├── app.js              # UI state, Flat Number filename & validation
    │   └── doc-converter.js    # Client-side Image/PDF/DOCX/Text to PDF merger
    └── vendor/                 # Local vendored libraries (zero external JS CDN)
        ├── pdf-lib.min.js
        ├── pdf.min.js
        ├── pdf.worker.min.js
        ├── mammoth.browser.min.js
        └── html2canvas.min.js
```

---

## Deploy on GitHub Pages

1. Push all files to the `main` branch.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, select **Deploy from a branch** → **`main`** → **`/ (root)`** and click **Save**.
4. Wait ~1 minute for GitHub Pages to publish at `https://gopalvaghasiya.github.io/solar-document-pdf/`.
