# Solar Document PDF Builder (સોલાર ડોક્યુમેન્ટ PDF મેકર)

A 100% client-side, privacy-first web application designed for **Solar Rooftop / PM Surya Ghar** applications. Collect all required documents in **any format (Image, PDF, DOC, DOCX, TXT, or plain Text)** and merge them into **one high-quality, print-ready A4 PDF** directly inside the browser — ready for **GitHub Pages** deployment.

## Included Solar Document Inputs

1. **લાઈટ બિલ (Light / Electricity Bill)** — Image, PDF, DOC/DOCX, or Text
2. **પાન કાર્ડ (PAN Card)** — Image, PDF, DOC/DOCX, or Text
3. **આધાર કાર્ડ (Aadhaar Card)** — Image (Front/Back), e-Aadhaar PDF (with password unlock support), DOC/DOCX, or Text
4. **કેન્સલ ચેક (Cancelled Cheque)** — Image, PDF, DOC/DOCX, or Text
5. **ઈમેલ આઈડી (Email ID)** — Text (plus optional file attachment)
6. **મોબાઈલ નંબર (Mobile Number)** — Text (plus optional file attachment)
7. **Extra Documents (Optional)** — Add additional documents (Roof Photo, Passport Photo, Quotation, etc.)

## Key Features

- **100% Client-Side & Private**: Zero files leave your device; all conversion and merging happens inside your browser.
- **High Quality Output**:
  - Images embedded at up to 300 DPI with EXIF auto-orientation, per-image 90° rotation, and Auto Portrait/Landscape A4 sizing (so wide Cancelled Cheques and PAN Cards stay sharp and legible).
  - Unencrypted PDFs merged losslessly (`pdf-lib` vector copy).
  - Password-protected PDFs (e.g., e-Aadhaar) unlocked and rendered at high DPI via `pdf.js`.
  - `.docx` (via `mammoth.js`), `.doc`, and `.txt` files converted cleanly into multi-page A4 PDF pages.
  - Bilingual Gujarati + English Summary Cover Page (Page 1) displaying Email ID, Mobile Number, Applicant Details, and exact page index.

## Deploy to GitHub Pages

1. Create a new repository on GitHub (e.g., `solar-document-pdf-builder`).
2. Push all files in this folder (`index.html`, `.nojekyll`, `assets/`, `README.md`) to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial Solar Document PDF Builder"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. In your GitHub repository, go to **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and click **Save**.
5. After ~1 minute, your live tool will be available at `https://<your-username>.github.io/<your-repo>/`.
