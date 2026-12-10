import type {
  ActivityEvent,
  DataSourceConnector,
  IndexedItem,
} from "../types/findit";

export const SAMPLE_INDEXED_ITEMS: IndexedItem[] = [
  {
    id: "item-python-whiteboard",
    title: "Deep Learning Whiteboard — Python Forward Pass & Backprop Notes",
    category: "Notes / Whiteboard",
    sourcePlatform: "Google Photos",
    inferredDate: "2026-11-18",
    indexedAt: "2026-12-08T14:22:00Z",
    fileName: "IMG_4821_whiteboard_cs440.jpg",
    filePath: "Google Photos / Albums / CS 440 Machine Learning",
    mimeType: "image/jpeg",
    fileSizeBytes: 2_840_120,
    previewImageUrl: "/src/assets/images/sample_python_notes_1796907739061.jpg",
    visualSummary:
      "Classroom photograph of a large white dry-erase board covered in blue and black marker notes titled 'Deep Learning: Backpropagation & Gradient Descent'. Features a multi-layer neural network diagram with Input nodes (x1, x2), Hidden Layers with ReLU activations and weights (W1, W2, W4, b1, b2), a Loss vs. Epochs chart comparing Training Loss and Validation Loss, Adam optimizer equations, and handwritten Python NumPy/PyTorch forward_pass and sigmoid code.",
    extractedText: `Deep Learning: Backpropagation & Gradient Descent
L = -1/m * sum(y * log(y_hat) + (1 - y) * log(1 - y_hat))
Input: x1, x2 -> Hidden Layers (W1, W2, W4, b1, b2, ReLU) -> Output y_hat

Model Evaluation | Optimizer: Adam

Python Code:
import numpy as np
import torch
def sigmoid(x): return 1 / (1 + np.exp(-x))
def forward_pass(X, W1, W2, b1, b2):
    z1 = np.dot(X, W1) + b1
    a1 = relu(z1)
    z2 = np.dot(a1, W2) + b2
    y_pred = sigmoid(z2)
    return y_pred

Graph: Loss vs Epochs (Training Loss, Validation Loss)`,
    tags: [
      "python",
      "whiteboard",
      "deep-learning",
      "neural-network",
      "backpropagation",
      "numpy",
      "lecture-notes",
    ],
    isSample: true,
  },
  {
    id: "item-college-id",
    title: "University of British Columbia — Student ID Card (Front)",
    category: "ID / Receipt",
    sourcePlatform: "Google Photos",
    inferredDate: "2026-09-04",
    indexedAt: "2026-12-08T14:20:00Z",
    fileName: "IMG_3109_ubc_student_card.jpg",
    filePath: "Google Photos / Camera Roll / Important IDs",
    mimeType: "image/jpeg",
    fileSizeBytes: 1_920_400,
    previewImageUrl: "/src/assets/images/sample_college_id_1796907738640.jpg",
    visualSummary:
      "Top-down photograph of a laminated University of British Columbia (UBC) student identification card attached to a dark navy woven lanyard on a wooden oak desk. Displays a student portrait photo, geometric blue accent stripe, barcode, and printed academic credentials.",
    extractedText: `UNIVERSITY OF BRITISH COLUMBIA (UBC)
SARAH JENKINS | STUDENT
STUDENT ID: 4920SB16
MAJOR: COMPUTER SCIENCE
VALID THRU: 05/2026
BARCODE: 1100893026
LIBRARY ENABLED`,
    tags: [
      "college-id",
      "student-id",
      "ubc",
      "identification",
      "card",
      "computer-science",
      "library",
    ],
    isSample: true,
  },
  {
    id: "item-ml-research-pdf",
    title: "Attention Mechanisms in Sparse Multimodal Retrieval (ML Research PDF)",
    category: "Document / PDF",
    sourcePlatform: "Google Drive",
    inferredDate: "2026-11-29",
    indexedAt: "2026-12-08T14:15:00Z",
    fileName: "Sparse_Multimodal_Retrieval_ML_2026.pdf",
    filePath: "Google Drive / Research Papers / Machine Learning",
    mimeType: "application/pdf",
    fileSizeBytes: 4_128_900,
    documentMeta: {
      pages: 14,
      author: "L. Chen, M. Alvarez, R. Patel — Stanford AI Lab",
      accentLabel: "ArXiv Preprint · 14 Pages",
      highlights: [
        "Hybrid dense-sparse embeddings cut retrieval latency by 41% across 10M multimodal items",
        "Cross-encoder reranking boosts Recall@5 from 78.4% to 94.2% on handwritten OCR queries",
        "Zero-shot visual grounding preserves spatial references without bounding-box supervision",
      ],
    },
    visualSummary:
      "14-page academic machine learning research paper downloaded to Google Drive detailing hybrid dense-sparse attention architectures for personal multimodal retrieval. Includes benchmark tables on Recall@5, ablation studies on OCR noise robustness, and architecture diagrams.",
    extractedText: `Title: Attention Mechanisms in Sparse Multimodal Retrieval Systems
Authors: Lin Chen, Mateo Alvarez, Rohan Patel (2026)

Abstract:
Personal digital archives combine heterogeneous modalities—photographs, handwritten whiteboard notes, receipts, scanned PDFs, and web pages—where traditional filename or lexical keyword search routinely fails. We introduce SparseCross-Attn, a lightweight machine learning retrieval pipeline pairing compact semantic indexing with cross-modal reranking.

Key Results:
- Evaluated on 1.2M multimodal personal documents including noisy smartphone OCR.
- Achieved 94.2% Recall@5 (+15.8% over BM25+CLIP baselines).
- Latency reduced by 41% using quantized sparse routing gates.
- Section 4.2 covers Transformer self-attention complexity O(N log N) with learned token pruning.`,
    tags: [
      "machine-learning",
      "pdf",
      "research-paper",
      "transformers",
      "attention",
      "retrieval",
      "ai",
    ],
    isSample: true,
  },
  {
    id: "item-flight-gmail",
    title: "Skyline Airlines E-Ticket & Flight Confirmation (LHR → JFK)",
    category: "Email Attachment",
    sourcePlatform: "Gmail",
    inferredDate: "2026-10-24",
    indexedAt: "2026-12-08T14:12:00Z",
    fileName: "Skyline_ETicket_SK305_Confirmation.eml",
    filePath: "Gmail / Inbox / Travel & Bookings",
    mimeType: "message/rfc822",
    fileSizeBytes: 342_100,
    previewImageUrl: "/src/assets/images/sample_travel_pass_1796907741408.jpg",
    emailMeta: {
      from: "bookings@skylineairlines.com",
      to: "sarah.jenkins@gmail.com",
      subject: "Your Flight Confirmation & Boarding Pass — SK305 (LHR to JFK)",
      sentAt: "Oct 21, 2026 · 09:14 AM",
    },
    visualSummary:
      "Flight confirmation email and boarding pass photo from Skyline Airlines for passenger Eliza J. Reed flying from London Heathrow (LHR) to New York (JFK) on Flight SK305. Boarding pass sits tucked into a navy British passport on a wooden airport lounge table beside an espresso cup.",
    extractedText: `From: bookings@skylineairlines.com
Subject: Your Flight Confirmation & Boarding Pass — SK305 (LHR to JFK)
Booking Reference: AX94K2
eTicket Number: 123456789
Passenger: ELIZA J. REED
Flight: SKYLINE AIRLINES SK305
Route: LONDON HEATHROW (LHR) -> NEW YORK (JFK)
Date: 24 OCT | Boarding Gate: B42 | Zone: 2 | Seat: 12A
Total Paid: $748.50 (Roundtrip Economy Plus, 1 Checked Bag Included)
Terminal: LHR Terminal 5 — Arrive 2 hours prior to departure.`,
    tags: [
      "flight",
      "boarding-pass",
      "gmail",
      "travel",
      "booking",
      "skyline-airlines",
      "receipt",
    ],
    isSample: true,
  },
  {
    id: "item-wifi-router",
    title: "Home Wi-Fi 6 Router Label — Netgear Nighthawk AX8 Password",
    category: "Photo",
    sourcePlatform: "Local Storage",
    inferredDate: "2026-10-12",
    indexedAt: "2026-12-08T14:10:00Z",
    fileName: "home_wifi_label_photo.jpg",
    filePath: "Local Device / Pictures / Apartment Setup",
    mimeType: "image/jpeg",
    fileSizeBytes: 1_512_880,
    previewImageUrl: "/src/assets/images/sample_wifi_router_1796907739259.jpg",
    visualSummary:
      "Close-up smartphone photograph of the rear specification sticker on a matte white Netgear Nighthawk AX8 (RAX80) Wi-Fi 6 router resting on a light wood shelf. Clearly shows the setup QR code, default 5GHz and 2.4GHz SSIDs, network password, serial number, and MAC address.",
    extractedText: `NETGEAR | NIGHTHAWK AX8
AX6000 Wi-Fi 6 Router | Model: RAX80
SETUP QR CODE
NETWORK CONFIGURATION (Default Settings)
SSID (Wi-Fi Network Name): NETGEAR80_5G | NETGEAR80
Network Key (Password): nighthawk1234
Serial Number (S/N): 6E8123A4567890
MAC Address: B8:6B:5A:11:22:33
Input: 12V 2.5A | FCC ID: PY318300438`,
    tags: [
      "wifi",
      "password",
      "router",
      "netgear",
      "network",
      "apartment",
      "qr-code",
    ],
    isSample: true,
  },
  {
    id: "item-github-repo",
    title: "semantic-search-kit — Local-First Hybrid Vector & OCR Engine",
    category: "Saved Link",
    sourcePlatform: "Web Links",
    inferredDate: "2026-12-02",
    indexedAt: "2026-12-08T14:05:00Z",
    fileName: "github.com/open-retrieval/semantic-search-kit",
    filePath: "Web Links / Bookmarks / Engineering Tools",
    mimeType: "text/html",
    url: "https://github.com/open-retrieval/semantic-search-kit",
    documentMeta: {
      author: "open-retrieval · TypeScript · 4.8k stars",
      accentLabel: "GitHub Repository · MIT License",
      highlights: [
        "Zero-dependency IndexedDB cosine similarity search with WebAssembly HNSW",
        "TypeScript SDK for chunking PDFs, Markdown, and OCR transcripts",
        "Drop-in React hooks for instant sub-20ms client filtering + LLM reranking",
      ],
    },
    visualSummary:
      "Saved GitHub repository bookmark for 'semantic-search-kit', an open-source TypeScript toolkit for building local-first semantic search interfaces with hybrid lexical and embedding retrieval, OCR chunking pipelines, and React hooks.",
    extractedText: `Repository: https://github.com/open-retrieval/semantic-search-kit
Description: Fast, privacy-first hybrid search engine combining BM25, IndexedDB vector storage, and multimodal LLM reranking in TypeScript.
Features:
- Multimodal ingestion adapters for JPEG, PNG, PDF, EML, and HTML bookmarks
- Incremental background indexing queue with pause/resume
- MIT Licensed, 4,820 GitHub stars, v2.4.1 release`,
    tags: [
      "github",
      "typescript",
      "semantic-search",
      "open-source",
      "bookmark",
      "vector-search",
    ],
    isSample: true,
  },
  {
    id: "item-store-receipt",
    title: "Tech Nexus Hardware Store Receipt — SSD, Mouse & Keyboard ($1,216.01)",
    category: "ID / Receipt",
    sourcePlatform: "Local Storage",
    inferredDate: "2026-10-26",
    indexedAt: "2026-12-08T14:01:00Z",
    fileName: "receipt_tech_nexus_oct26.jpg",
    filePath: "Local Device / Documents / Expense Receipts",
    mimeType: "image/jpeg",
    fileSizeBytes: 1_780_210,
    previewImageUrl: "/src/assets/images/sample_store_receipt_1796907739072.jpg",
    visualSummary:
      "Top-down photo of a printed thermal receipt from Tech Nexus in San Francisco resting on a dark slate desk next to a black pen and an open expense notebook. Itemizes five workstation and hardware purchases paid via Visa ending in 7891.",
    extractedText: `TECH NEXUS
984 Mission St., San Francisco, CA 94103 | (415) 555-0129
OCT 26, 2023 · 2:48 PM
SKU 14985 — ASUS ROG ALLY (512GB): $699.99
SKU 21073 — WD_BLACK 2TB SSD: $149.99
SKU 33401 — ANKER DOCK STATION: $89.50
SKU 45112 — LOGITECH MX MASTER 3S: $99.99
SKU 08765 — KEYCHRON K2 KB: $79.99
SUBTOTAL: $1,119.46
TAX (8.625%): $96.55
TOTAL: $1,216.01
PAID (VISA ****7891): $1,216.01`,
    tags: [
      "receipt",
      "expenses",
      "hardware",
      "tech-nexus",
      "warranty",
      "tax-deductible",
      "san-francisco",
    ],
    isSample: true,
  },
  {
    id: "item-system-sketch",
    title: "Microservices Architecture Notebook Sketch — API Gateway & Kafka",
    category: "Notes / Whiteboard",
    sourcePlatform: "Local Storage",
    inferredDate: "2026-10-24",
    indexedAt: "2026-12-08T13:58:00Z",
    fileName: "notebook_p35_microservices_v12.jpg",
    filePath: "Local Device / Scans / System Design Notebook",
    mimeType: "image/jpeg",
    fileSizeBytes: 2_310_400,
    previewImageUrl: "/src/assets/images/sample_system_sketch_1796907742132.jpg",
    visualSummary:
      "Overhead photograph of an open dot-grid notebook (page 35) next to a matte black fountain pen on an oak desk. Shows a crisp hand-drawn microservices flowchart connecting Web UI, API Gateway Load Balancer, JWT Auth Service, Product Service with Redis Cache and PostgreSQL, Order Service, and a Kafka Event Bus.",
    extractedText: `Microservices Architecture Sketch — V1.2 (24 Oct, Page 35)
Flow:
User Interface (Web) --HTTPS Request--> API Gateway (Load Balancer)
API Gateway --Fetch Data--> Auth Service (JWT) --> User DB
API Gateway --> Product Service <--Read Cache--> Redis Cache (Query)
Product Service <--> PostgreSQL Database
Product Service --Write Order--> Order Service --Publish Event--> Event Bus (Kafka)
Order Service --Write Order--> Order DB <--> Event Bus (Kafka)
Margin Notes: Microservices Architecture, Docker Containers, Data Consistency`,
    tags: [
      "system-design",
      "architecture",
      "microservices",
      "kafka",
      "redis",
      "postgresql",
      "notebook",
    ],
    isSample: true,
  },
  {
    id: "item-apartment-lease",
    title: "Annual Renter's Insurance & Lease Renewal Summary (2026–2027)",
    category: "Document / PDF",
    sourcePlatform: "Google Drive",
    inferredDate: "2026-11-01",
    indexedAt: "2026-12-08T13:52:00Z",
    fileName: "Lease_Renewal_Insurance_Policy_2026.pdf",
    filePath: "Google Drive / Personal Admin / Housing & Insurance",
    mimeType: "application/pdf",
    fileSizeBytes: 980_450,
    documentMeta: {
      pages: 4,
      author: "Pacific Coast Residential & Lemonade Policy #PN-88412",
      accentLabel: "Signed PDF · 4 Pages",
      highlights: [
        "Monthly rent locked at $2,450/mo from Nov 1, 2026 through Oct 31, 2027",
        "Personal property coverage: $35,000 ($250 deductible) — Policy #PN-88412",
        "Building access fob #409B & garage spot P2-14 included in addendum",
      ],
    },
    visualSummary:
      "4-page signed PDF combining the 2026–2027 residential lease renewal schedule and active renter's insurance certificate for Unit 604. Lists monthly rent, security deposit, policy number PN-88412, and garage parking assignment.",
    extractedText: `RESIDENTIAL LEASE RENEWAL & INSURANCE CERTIFICATE
Tenant: Sarah Jenkins | Unit: 604, 415 Alder Ave
Term: November 1, 2026 – October 31, 2027
Monthly Base Rent: $2,450.00 (Due on the 1st)
Parking Space Assigned: P2-14 | Key Fob ID: 409B
Renter's Insurance Policy Number: PN-88412
Coverage Limit: $35,000 Personal Property / $100,000 Liability
Deductible: $250 | Emergency Maintenance Hotline: (604) 555-0194`,
    tags: [
      "lease",
      "insurance",
      "apartment",
      "housing",
      "policy",
      "pdf",
      "contract",
    ],
    isSample: true,
  },
  {
    id: "item-gmail-invoice",
    title: "Cloud GPU Compute Invoice & Scholarship Reimbursement Thread",
    category: "Email Attachment",
    sourcePlatform: "Gmail",
    inferredDate: "2026-12-01",
    indexedAt: "2026-12-08T13:45:00Z",
    fileName: "Invoice_Nov2026_GPU_Grant.eml",
    filePath: "Gmail / Inbox / University Grants",
    mimeType: "message/rfc822",
    fileSizeBytes: 184_200,
    emailMeta: {
      from: "grants-finance@cs.ubc.ca",
      to: "sarah.jenkins@gmail.com",
      subject: "Approved: November GPU Compute Reimbursement ($186.40) — Ref #GR-2026-91",
      sentAt: "Dec 1, 2026 · 03:42 PM",
    },
    documentMeta: {
      author: "CS Department Finance Office",
      accentLabel: "Gmail Thread · 1 Attachment",
      highlights: [
        "Reimbursement of $186.40 approved for A100 training runs on thesis project",
        "Direct deposit scheduled for Dec 12, 2026 under Grant Reference #GR-2026-91",
        "Remaining student compute stipend balance: $613.60 for Winter term",
      ],
    },
    visualSummary:
      "Email thread from the Computer Science department finance office confirming approval of a $186.40 reimbursement for November cloud GPU compute expenses, citing reference number GR-2026-91 and remaining winter term stipend balance.",
    extractedText: `From: grants-finance@cs.ubc.ca
To: sarah.jenkins@gmail.com
Subject: Approved: November GPU Compute Reimbursement ($186.40) — Ref #GR-2026-91
Date: December 1, 2026

Hi Sarah,
Your reimbursement claim for November cloud GPU compute hours ($186.40) used for your Multimodal Retrieval thesis experiments has been approved.
Reference Number: GR-2026-91
Payout Date: December 12, 2026 (Direct Deposit)
Remaining Student Research Compute Stipend: $613.60.`,
    tags: [
      "gmail",
      "reimbursement",
      "invoice",
      "gpu",
      "grant",
      "university",
      "receipt",
    ],
    isSample: true,
  },
];

export const INITIAL_CONNECTORS: DataSourceConnector[] = [
  {
    id: "source-local",
    platform: "Local Storage",
    displayName: "Local Device & Folders",
    description:
      "Index photos, screenshots, PDFs, and notes directly from folders on your computer or phone.",
    status: "Connected",
    lastSyncedAt: "2026-12-10T04:45:00Z",
    accountLabel: "Browser File System Access",
    readOnlyScopes: [
      "Read selected local folders via File System Access API (read-only)",
      "Process user-dropped images, PDFs, and text documents",
      "Zero background disk scanning outside selected folders",
    ],
  },
  {
    id: "source-gmail",
    platform: "Gmail",
    displayName: "Gmail & Attachments",
    description:
      "Extract flight confirmations, receipts, invoices, and PDF or image attachments from your inbox.",
    status: "Connected",
    lastSyncedAt: "2026-12-10T04:12:00Z",
    accountLabel: "sarah.jenkins@gmail.com",
    readOnlyScopes: [
      "https://www.googleapis.com/auth/gmail.readonly — Read message metadata, snippets, and attachments",
      "No send, delete, or modify inbox permissions requested",
      "Excludes Spam and Trash folders automatically",
    ],
  },
  {
    id: "source-gdrive",
    platform: "Google Drive",
    displayName: "Google Drive & Docs",
    description:
      "Index research PDFs, lecture slides, leases, and spreadsheets from selectively synced folders.",
    status: "Connected",
    lastSyncedAt: "2026-12-10T03:30:00Z",
    accountLabel: "sarah.jenkins@gmail.com",
    selectedFolders: ["Research Papers", "Personal Admin", "University Notes"],
    availableFolders: [
      "Research Papers",
      "Personal Admin",
      "University Notes",
      "Tax & Financial Archive",
      "Shared Team Docs",
    ],
    readOnlyScopes: [
      "https://www.googleapis.com/auth/drive.readonly — Read-only access to user-selected folders",
      "Cannot edit, share, or delete Drive documents",
      "Respects folder exclusion rules at sync time",
    ],
  },
  {
    id: "source-gphotos",
    platform: "Google Photos",
    displayName: "Google Photos / Camera Roll",
    description:
      "Automatically OCR screenshots, ID cards, whiteboards, Wi-Fi stickers, and paper receipts.",
    status: "Connected",
    lastSyncedAt: "2026-12-10T04:30:00Z",
    accountLabel: "sarah.jenkins@gmail.com",
    readOnlyScopes: [
      "https://www.googleapis.com/auth/photoslibrary.readonly — Read photos and album metadata",
      "OCR & visual descriptions stored exclusively in your private index",
      "Never used to train external AI models",
    ],
  },
  {
    id: "source-links",
    platform: "Web Links",
    displayName: "Saved Links & Bookmarks",
    description:
      "Fetch and semantically summarize articles, GitHub repositories, documentation, and browser bookmark exports.",
    status: "Connected",
    lastSyncedAt: "2026-12-10T04:50:00Z",
    accountLabel: "Chrome & Manual URLs",
    readOnlyScopes: [
      "Fetch public HTTP/HTTPS web pages on explicit user action",
      "Parse uploaded Netscape Bookmark HTML exports locally",
      "Blocks private and internal network addresses",
    ],
  },
];

export const INITIAL_ACTIVITY_LOG: ActivityEvent[] = [
  {
    id: "act-1",
    timestamp: "2026-12-10T04:50:00Z",
    type: "sync",
    title: "Synced Saved Links & Bookmarks",
    detail: "Verified 1 indexed web bookmark with live summary metadata.",
    sourcePlatform: "Web Links",
  },
  {
    id: "act-2",
    timestamp: "2026-12-10T04:30:00Z",
    type: "index",
    title: "Completed OCR on Google Photos album",
    detail: "Extracted handwritten Python code from IMG_4821_whiteboard_cs440.jpg and UBC ID card fields.",
    sourcePlatform: "Google Photos",
  },
  {
    id: "act-3",
    timestamp: "2026-12-10T04:12:00Z",
    type: "permission",
    title: "Read-only Gmail scope verified",
    detail: "Confirmed gmail.readonly scope with zero write or delete access.",
    sourcePlatform: "Gmail",
  },
  {
    id: "act-4",
    timestamp: "2026-12-10T03:30:00Z",
    type: "index",
    title: "Indexed 2 PDFs from Google Drive",
    detail: "Processed Sparse_Multimodal_Retrieval_ML_2026.pdf and Lease_Renewal_Insurance_Policy_2026.pdf.",
    sourcePlatform: "Google Drive",
  },
];

export const SAMPLE_SYNC_GMAIL_THREAD = {
  fileName: "Conference_Hotel_Receipt_NeurIPS.eml",
  textContent: `From: reservations@harborviewhotel.com
To: sarah.jenkins@gmail.com
Subject: Receipt & Check-in Details — Harborview Downtown (Confirmation #HV-55821)
Date: December 5, 2026

Thank you for staying at Harborview Downtown Hotel for the AI Systems Symposium.
Confirmation Number: HV-55821
Check-in: Dec 2, 2026 (3:00 PM) | Check-out: Dec 5, 2026 (11:00 AM)
Room: Deluxe King #1408 | Wi-Fi Access Code: HARBOR-2026
3 Nights @ $195.00 + Taxes ($78.40) = Total Paid: $663.40 (Corporate Visa ****7891).`,
};

export const EXAMPLE_QUERIES = [
  "Find the photograph of my Python notes from last month",
  "Show me the PDF about machine learning I downloaded",
  "Where is my college ID card photo?",
  "Find my flight booking or receipt from Gmail",
  "What is my student ID number on my college card?",
  "What is the Wi-Fi password on my router photo?",
];
