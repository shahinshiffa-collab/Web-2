# Online Campus Club & Activity Portal (CampusPulse) + CampusPay INR

**Author:** Shahin Shiffa  
**Institution:** SRM TRP Engineering College, Tiruchirappalli  
**Course:** 2611CSSJ102 – Web Essentials (Semester 01, AY 2026–2027)  
**Assessment:** Assignment 2 – Mini Project (Project No. 5)

## Overview
A responsive, Apple iOS 26 Liquid Glass web application built with HTML5, CSS3, Bootstrap 5, and Vanilla JavaScript. Students can explore campus clubs, inspect club schedules, propose new student-led clubs, register for memberships, generate printable Apple Wallet-style Digital Membership Passes, RSVP to upcoming events with a live hackathon countdown, and complete realistic simulated INR payments via **CampusPay**.

## SDG Alignment
- **SDG 9:** Industry, Innovation, and Infrastructure
- **Target 9.5:** Enhance scientific research and upgrade technological capabilities
- **Integration Level:** Level 2 – Design Alignment

## Key Features
- **3 Rich iOS Pro Themes:** Switch seamlessly via the animated navbar pill switcher between **Deep Burgundy Pro** *(default)*, **Obsidian Titanium**, and **Pearl White** with saved `localStorage` preference.
- **Apple iOS 26 Liquid Glass & Spatial Motion:** Rotating conic specular rim trace (`@property --rim-angle`), diagonal glass glint sweeps, subtle 3D tilt cards, magnetic buttons, liquid ripple shockwaves, iOS sheet-depth background scaling on modals, and a top-center morphing Dynamic Island.
- **CampusPay INR Simulated Payment Gateway (`payment.css` & `payment.js`):**
  - **UPI / QR:** Offline dynamic SVG UPI QR code (`campuspulse@srmtrp`), live QR countdown, GPay/PhonePe/Paytm/BHIM quick-pay buttons, VPA verification (`@okhdfcbank`, `@ybl`, `@oksbi`, `@paytm`), and an interactive 4-digit NPCI UPI PIN keypad.
  - **Credit / Debit Card:** Interactive 3D flipping card preview, live network detection (RuPay, Visa, Mastercard, Amex), strict Luhn checksum & expiry validation, and 1-click Test Card autofill.
  - **3D Secure 2.0 Bank OTP:** Fresh 6-digit OTP per checkout, simulated Indian bank SMS banner with 1-click autofill, paste support, attempt tracking, and 30-second resend timer.
  - **Netbanking & Wallets:** Major Indian banks + pre-loaded **SRM CampusPay Smart Wallet (`₹2,500.00`)** with `+ Add ₹500` top-ups, instant refunds, and persistent transaction ledger.
  - **Official GST Receipts:** Generates Payment ID (`pay_SRM26...`), 12-digit NPCI RRN, Order ID, 18% GST breakdown, clean Print/PDF output, and downloadable standalone HTML invoices.
- **Digital Membership Pass:** Generates a printable/PDF 3D holographic Apple Wallet-style club ID card for joined clubs.
- **Live Hackathon Countdown:** Real-time ticking countdown (`Days : Hrs : Mins : Secs`) for the SDG 9.5 Smart Campus Hackathon.

## Demo Credentials & Promo Codes
- **Promo Codes:** `SRM20` (20% off), `SDG95` (₹50 off), `FREE100` (100% scholarship waiver)
- **Test Cards:**
  - Visa (Success): `4242 4242 4242 4242`
  - RuPay (Success): `6070 9311 2233 4459`
  - Mastercard (Success): `5555 5555 5555 4444`
  - Bank Decline Test: `4000 0000 0000 0002`
- **Failure Simulator:** Use the **Demo Mode Outcome** pills inside the checkout modal to test `Auto Success`, `Bank Declined`, `Low Balance`, or `UPI Timeout`.

## Files Included
- `index.html` — Main portal layout, modals, CampusPay checkout UI, and official receipt template
- `style.css` — Apple iOS 26 Liquid Glass themes, animations, and print scopes
- `payment.css` — CampusPay INR gateway, 3D card, UPI QR, OTP, and receipt styles
- `payment.js` — CampusPay INR simulated payment engine, QR generator, Luhn & 3DS 2.0 OTP logic
- `script.js` — Club directory, event RSVP, Digital Pass, My Activity wallet & payment ledger integration
- `README.md` — Project documentation and GitHub Pages deployment guide

## Deploy on GitHub Pages
1. Extract `campus-club-portal-shahin-shiffa-v4-campuspay.zip` so you have `index.html`, `style.css`, `payment.css`, `payment.js`, `script.js`, and `README.md`.
2. Create a new public repository on GitHub (e.g., `campuspulse-portal`) and upload all 6 files directly to the root.
3. Go to **Settings → Pages**, set **Branch** to `main` and folder to `/ (root)`, then click **Save**.
4. Your live site will be published at `https://<your-username>.github.io/campuspulse-portal/`.
