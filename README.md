# Saral Green Valley (G Building) — સોલાર ડોક્યુમેન્ટ PDF મેકર

A simple, mobile-friendly, 100% client-side web tool built specifically for **Saral Green Valley — G Building** solar document collection. Enter your **Flat Number** and all **6 mandatory details** in **any format (Image, PDF, DOC, DOCX, TXT, or plain Text)** to generate **one clean, high-quality A4 PDF**.

- **Live App (GitHub Pages)**: https://gopalvaghasiya.github.io/solar-document-pdf/
- **Repository**: https://github.com/gopalvaghasiya/solar-document-pdf

---

## 3 સરળ સ્ટેપ્સ (How to Use)

1. **ફ્લેટ નંબર (Flat Number) લખો** *(ફરજિયાત)* — દા.ત. `G-101` અથવા `101`.
   - ફાઈનલ PDF નું નામ આપમેળે `Flat_G-101_Saral_Green_Valley_G_Solar.pdf` બનશે અને **Saral Green Valley - G Building** તથા ફ્લેટ નંબર PDF ની અંદર દરેક જગ્યાએ દેખાશે.
2. **6 ફરજિયાત વિગતો ઉમેરો** *(ફોટો, PDF, Word ફાઈલ અથવા લખાણ — ગમે તે મૂકી શકો છો)*:
   1. **લાઈટ બિલ (Light Bill)** — Image, PDF, DOC/DOCX, or Text
   2. **પાન કાર્ડ (PAN Card)** — Image, PDF, DOC/DOCX, or Text
   3. **આધાર કાર્ડ (Aadhaar Card)** — Image (Front/Back), e-Aadhaar PDF (supports password unlock), DOC/DOCX, or Text
   4. **કેન્સલ ચેક (Cancelled Cheque)** — Image, PDF, DOC/DOCX, or Text
   5. **ઈમેલ આઈડી (Email ID)** — Valid Email ID (or optional file attachment)
   6. **મોબાઈલ નંબર (Mobile Number)** — Valid 10-digit Mobile Number (or optional file attachment)
   - *(વૈકલ્પિક)* વધારાના કોઈ ડોક્યુમેન્ટ ઉમેરવા માટે **"+ બીજું ડોક્યુમેન્ટ ઉમેરો"** વાપરી શકો છો.
3. **"ફાઈનલ PDF બનાવો"** પર ક્લિક કરી **PDF Download** કરો. *(બધી ફરજિયાત વિગતો ભર્યા વગર PDF submit નહીં થાય.)*

---

## Key Features

- **Society & Flat Number Branding**: Highlights **Saral Green Valley • G Building** and the **Flat Number** on the website, in the generated PDF filename, on the Page 1 Cover Summary, and on page headers.
- **Strict Mandatory Validation**: Blocks incomplete submissions and highlights missing or invalid fields clearly in Gujarati.
- **100% Privacy & Client-Side**: All images, PDFs, Word documents, and text are processed directly inside your browser—nothing is ever uploaded to any server.
- **Mobile-Responsive & Non-Technical Friendly**: Large touch buttons, clear Gujarati + English labels, 3-step guide, and collapsible Advanced Settings.
- **High-Quality PDF Generation**:
  - **Images (`JPG`, `PNG`, `WEBP`, `BMP`, `GIF`)**: EXIF auto-orientation, 90° rotate button, auto Portrait/Landscape A4 sizing.
  - **PDFs (`PDF`)**: Lossless vector merging via `pdf-lib`, plus inline password unlock and high-DPI rendering via `pdf.js` for encrypted PDFs (such as e-Aadhaar).
  - **Word & Text (`DOC`, `DOCX`, `TXT`, Text)**: Cleanly paginated into crisp A4 pages with full Gujarati Unicode support.
