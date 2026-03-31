const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const PptxGenJS = require("pptxgenjs");

const ROOT = path.resolve(__dirname, "..");
const OUTPUT_DIR = path.join(ROOT, "artifacts", "presentation");
const DIAGRAM_DIR = path.join(OUTPUT_DIR, "diagrams");
const PPTX_PATH = path.join(OUTPUT_DIR, "chainshield-hackathon-deck.pptx");
const MERMAID_CONFIG_PATH = path.join(OUTPUT_DIR, "mermaid.config.json");
const PUPPETEER_CONFIG_PATH = path.join(OUTPUT_DIR, "puppeteer.config.json");

const COLORS = {
  bg: "08111F",
  panel: "0F1C30",
  panelAlt: "132740",
  text: "F5F7FB",
  muted: "9FB3C8",
  border: "223A5A",
  cyan: "2ED8FF",
  blue: "4F7CFF",
  teal: "18D39E",
  amber: "FFC857",
  coral: "FF7A59",
  pink: "FF4FD8",
  violet: "8B7CFF",
  white: "FFFFFF",
  darkText: "0A1020",
};

const PPT_W = 13.333;
const PPT_H = 7.5;

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2));
}

function run(command, args) {
  execFileSync(command, args, {
    cwd: ROOT,
    stdio: "inherit",
  });
}

function renderMermaid(name, source, width, height) {
  const inputPath = path.join(DIAGRAM_DIR, `${name}.mmd`);
  const outputPath = path.join(DIAGRAM_DIR, `${name}.png`);
  fs.writeFileSync(inputPath, source);

  const npxBin = process.platform === "win32" ? "npx.cmd" : "npx";
  run(npxBin, [
    "mmdc",
    "-i",
    inputPath,
    "-o",
    outputPath,
    "-e",
    "png",
    "-w",
    String(width),
    "-H",
    String(height),
    "-b",
    "transparent",
    "-c",
    MERMAID_CONFIG_PATH,
    "-p",
    PUPPETEER_CONFIG_PATH,
  ]);

  return outputPath;
}

function addGlow(slide, x, y, w, h, color, transparency) {
  slide.addShape("ellipse", {
    x,
    y,
    w,
    h,
    line: { color, transparency: 100 },
    fill: { color, transparency },
  });
}

function addBackdrop(slide, accent = COLORS.cyan) {
  slide.background = { color: COLORS.bg };
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: PPT_W,
    h: PPT_H,
    line: { color: COLORS.bg, transparency: 100 },
    fill: { color: COLORS.bg },
  });
  addGlow(slide, -0.7, -0.5, 3.3, 2.3, accent, 82);
  addGlow(slide, 10.8, 5.1, 3.2, 2.3, COLORS.pink, 88);
  slide.addShape("rect", {
    x: 0.45,
    y: 0.36,
    w: 12.43,
    h: 0.02,
    line: { color: COLORS.border, transparency: 100 },
    fill: { color: COLORS.border },
  });
  slide.addText("ChainShield", {
    x: 0.45,
    y: 0.1,
    w: 2.2,
    h: 0.25,
    fontFace: "Aptos",
    fontSize: 10,
    bold: true,
    color: COLORS.cyan,
    margin: 0,
  });
}

function addSlideNumber(slide, n) {
  slide.addText(String(n).padStart(2, "0"), {
    x: 12.35,
    y: 7.03,
    w: 0.5,
    h: 0.2,
    align: "right",
    fontFace: "Aptos",
    fontSize: 9,
    bold: true,
    color: COLORS.muted,
    margin: 0,
  });
}

function addTitle(slide, title, subtitle, accent) {
  slide.addText(title, {
    x: 0.7,
    y: 0.72,
    w: 8.4,
    h: 0.9,
    fontFace: "Aptos Display",
    fontSize: 24,
    bold: true,
    color: COLORS.text,
    margin: 0,
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.72,
      y: 1.55,
      w: 8.8,
      h: 0.38,
      fontFace: "Aptos",
      fontSize: 11,
      color: COLORS.muted,
      margin: 0,
    });
  }
  slide.addShape("roundRect", {
    x: 0.72,
    y: 2.02,
    w: 1.15,
    h: 0.08,
    rectRadius: 0.02,
    line: { color: accent, transparency: 100 },
    fill: { color: accent },
  });
}

function addBulletList(slide, bullets, x, y, w, h, fontSize = 16) {
  const runs = [];
  bullets.forEach((bullet, index) => {
    runs.push({
      text: bullet,
      options: {
        bullet: { indent: 18 },
        breakLine: index < bullets.length - 1,
      },
    });
  });

  slide.addText(runs, {
    x,
    y,
    w,
    h,
    fontFace: "Aptos",
    fontSize,
    color: COLORS.text,
    breakLine: false,
    valign: "top",
    paraSpaceAfterPt: 10,
    margin: 0,
  });
}

function addCard(slide, x, y, w, h, title, body, accent) {
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.08,
    line: { color: COLORS.border, pt: 1.2 },
    fill: { color: COLORS.panelAlt, transparency: 8 },
    shadow: {
      type: "outer",
      color: "000000",
      blur: 2,
      angle: 45,
      distance: 2,
      opacity: 0.18,
    },
  });
  slide.addShape("roundRect", {
    x: x + 0.18,
    y: y + 0.18,
    w: 0.75,
    h: 0.16,
    rectRadius: 0.03,
    line: { color: accent, transparency: 100 },
    fill: { color: accent },
  });
  slide.addText(title, {
    x: x + 0.2,
    y: y + 0.42,
    w: w - 0.4,
    h: 0.35,
    fontFace: "Aptos Display",
    fontSize: 15,
    bold: true,
    color: COLORS.white,
    margin: 0,
  });
  slide.addText(body, {
    x: x + 0.2,
    y: y + 0.85,
    w: w - 0.35,
    h: h - 1.0,
    fontFace: "Aptos",
    fontSize: 10,
    color: COLORS.muted,
    margin: 0,
    valign: "top",
    breakLine: true,
  });
}

function addCodePanel(slide, x, y, w, h, title, code) {
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.06,
    line: { color: COLORS.border, pt: 1.1 },
    fill: { color: "0B1628" },
  });
  slide.addText(title, {
    x: x + 0.22,
    y: y + 0.16,
    w: w - 0.44,
    h: 0.24,
    fontFace: "Aptos",
    fontSize: 10,
    bold: true,
    color: COLORS.cyan,
    margin: 0,
  });
  slide.addText(code, {
    x: x + 0.24,
    y: y + 0.48,
    w: w - 0.42,
    h: h - 0.64,
    fontFace: "Courier New",
    fontSize: 9,
    color: "DCE7F7",
    margin: 0,
    valign: "top",
    breakLine: true,
  });
}

function addSectionTag(slide, label, x, y, accent) {
  slide.addShape("roundRect", {
    x,
    y,
    w: 1.6,
    h: 0.34,
    rectRadius: 0.08,
    line: { color: accent, transparency: 100 },
    fill: { color: accent, transparency: 10 },
  });
  slide.addText(label, {
    x: x + 0.12,
    y: y + 0.08,
    w: 1.3,
    h: 0.16,
    fontFace: "Aptos",
    fontSize: 9,
    bold: true,
    color: accent,
    margin: 0,
    align: "center",
  });
}

function buildSlides(pptx, diagrams) {
  let page = 1;

  const slide1 = pptx.addSlide();
  addBackdrop(slide1, COLORS.cyan);
  addSlideNumber(slide1, page++);
  addGlow(slide1, 8.7, 0.8, 3.4, 2.1, COLORS.violet, 86);
  slide1.addText("Blockchain Insurance\nfor the Decentralized Age", {
    x: 0.7,
    y: 1.15,
    w: 7.1,
    h: 1.75,
    fontFace: "Aptos Display",
    fontSize: 24,
    bold: true,
    color: COLORS.text,
    margin: 0,
  });
  slide1.addText(
    "A hackathon deck for ChainShield: a Hardhat + Solidity + React dApp that turns policy purchase, premium collection, claim filing, and ETH payouts into transparent on-chain flows.",
    {
      x: 0.72,
      y: 3.15,
      w: 6.55,
      h: 0.78,
      fontFace: "Aptos",
      fontSize: 12,
      color: COLORS.muted,
      margin: 0,
      valign: "mid",
    }
  );
  addSectionTag(slide1, "HACKATHON PITCH", 0.72, 0.62, COLORS.cyan);
  addCard(
    slide1,
    8.15,
    1.05,
    4.35,
    1.55,
    "Core idea",
    "Insurance logic becomes executable code.\nUsers interact with policies using wallets, not paperwork.",
    COLORS.teal
  );
  addCard(
    slide1,
    8.15,
    2.85,
    4.35,
    1.55,
    "Why it matters",
    "Policy state, premium payments, claim history, and payout events become auditable on Ethereum-style infrastructure.",
    COLORS.amber
  );
  addCard(
    slide1,
    8.15,
    4.65,
    4.35,
    1.55,
    "What to watch",
    "Wallet connect.\nSmart contract execution.\nOn-chain storage.\nDirect ETH payout path.",
    COLORS.pink
  );

  const slide2 = pptx.addSlide();
  addBackdrop(slide2, COLORS.coral);
  addSlideNumber(slide2, page++);
  addTitle(
    slide2,
    "Why blockchain changes insurance",
    "From opaque institution-driven workflows to programmable and verifiable execution",
    COLORS.coral
  );
  addCard(
    slide2,
    0.75,
    2.35,
    3.05,
    3.7,
    "Legacy pain",
    "Manual approval chains\nScattered records\nPoor visibility into claim status\nUser identity locked in platform accounts\nSlow payouts and weak auditability",
    COLORS.coral
  );
  addCard(
    slide2,
    4.1,
    2.35,
    3.05,
    3.7,
    "Blockchain gain",
    "State lives in contract storage\nWallet address is the user identity\nTransactions are signed and time-stamped\nBusiness rules are enforced in Solidity\nEvents create a public execution trail",
    COLORS.cyan
  );
  addCard(
    slide2,
    7.45,
    2.35,
    5.15,
    3.7,
    "ChainShield value proposition",
    "The dApp uses Ethereum-style mechanics to make policy purchase, premium renewal, claim submission, and payout logic auditable by design.\n\nInstead of trusting internal dashboards, users can trust contract state, transaction signatures, and emitted events.",
    COLORS.teal
  );

  const slide3 = pptx.addSlide();
  addBackdrop(slide3, COLORS.blue);
  addSlideNumber(slide3, page++);
  addTitle(
    slide3,
    "System architecture",
    "The repo already implements the full dApp stack from wallet connection to contract deployment",
    COLORS.blue
  );
  addCard(slide3, 0.8, 2.2, 2.75, 2.25, "React + Vite UI", "Routes for landing page, dashboard, buy policy, claims, my policies, and admin views.", COLORS.cyan);
  addCard(slide3, 3.65, 2.2, 2.75, 2.25, "WalletContext", "Uses BrowserProvider, signer creation, chain switching to 31337, and owner detection.", COLORS.violet);
  addCard(slide3, 6.5, 2.2, 2.75, 2.25, "InsurancePolicy.sol", "Stores policies and claims in mappings, validates calls, emits events, and handles ETH payouts.", COLORS.teal);
  addCard(slide3, 9.35, 2.2, 2.95, 2.25, "Hardhat toolchain", "Compiles Solidity 0.8.24, deploys locally, exports ABI + address to the frontend, and runs behavioral tests.", COLORS.amber);
  slide3.addShape("line", {
    x: 2.95,
    y: 5.05,
    w: 7.15,
    h: 0,
    line: { color: COLORS.border, pt: 1.4 },
  });
  addBulletList(
    slide3,
    [
      "MetaMask acts as the signing boundary: seed phrase and private key never leave the wallet.",
      "The frontend is a transaction composer and state reader, not the source of truth.",
      "The contract is the policy ledger, rules engine, and payout controller.",
    ],
    0.95,
    5.28,
    11.5,
    1.25,
    14
  );

  const slide4 = pptx.addSlide();
  addBackdrop(slide4, COLORS.violet);
  addSlideNumber(slide4, page++);
  addTitle(
    slide4,
    "Solidity contract model",
    "The blockchain implementation is centered in InsurancePolicy.sol",
    COLORS.violet
  );
  addCodePanel(
    slide4,
    0.8,
    2.05,
    5.95,
    4.75,
    "State model",
    "enum PolicyType { Health, Vehicle, Life, Property }\n" +
      "enum PolicyStatus { Active, Expired, Cancelled }\n" +
      "enum ClaimStatus { Pending, Approved, Rejected }\n\n" +
      "mapping(uint256 => Policy) public policies;\n" +
      "mapping(uint256 => Claim) public claims;\n" +
      "mapping(address => uint256[]) public userPolicies;\n" +
      "mapping(address => uint256[]) public userClaims;\n" +
      "mapping(uint256 => uint256[]) public policyClaims;"
  );
  addCard(
    slide4,
    7.05,
    2.05,
    5.45,
    1.45,
    "Policy struct",
    "Holds holder address, policy type, status, coverage amount, premium amount, dates, next premium due, total paid, and existence flag.",
    COLORS.cyan
  );
  addCard(
    slide4,
    7.05,
    3.75,
    5.45,
    1.45,
    "Claim struct",
    "Links claimant and policy, stores amount, description, status, filed/resolved timestamps, and rejection reason.",
    COLORS.teal
  );
  addCard(
    slide4,
    7.05,
    5.45,
    5.45,
    1.35,
    "Events",
    "PolicyPurchased, PremiumPaid, ClaimFiled, ClaimApproved, ClaimRejected, PolicyCancelled, PolicyRenewed, FundsWithdrawn",
    COLORS.amber
  );

  const slide5 = pptx.addSlide();
  addBackdrop(slide5, COLORS.amber);
  addSlideNumber(slide5, page++);
  addTitle(
    slide5,
    "Policy economics are hard-coded on-chain",
    "Pricing and coverage are explicit contract rules, not hidden backend logic",
    COLORS.amber
  );
  slide5.addTable(
    [
      [
        { text: "Policy type", options: { bold: true, color: COLORS.darkText } },
        { text: "Premium / month", options: { bold: true, color: COLORS.darkText } },
        { text: "Coverage", options: { bold: true, color: COLORS.darkText } },
        { text: "Multiplier", options: { bold: true, color: COLORS.darkText } },
      ],
      ["Health", "0.005 ETH", "0.25 ETH", "50x"],
      ["Vehicle", "0.008 ETH", "0.32 ETH", "40x"],
      ["Life", "0.010 ETH", "1.00 ETH", "100x"],
      ["Property", "0.006 ETH", "0.36 ETH", "60x"],
    ],
    {
      x: 0.9,
      y: 2.2,
      w: 5.4,
      h: 3.3,
      border: { type: "solid", color: COLORS.border, pt: 1 },
      fill: COLORS.panelAlt,
      color: COLORS.text,
      fontFace: "Aptos",
      fontSize: 11,
      rowH: [0.5, 0.45, 0.45, 0.45, 0.45],
      colW: [1.6, 1.35, 1.3, 1.1],
      margin: 0.08,
      valign: "mid",
    }
  );
  addCard(
    slide5,
    7.0,
    2.2,
    5.3,
    1.35,
    "Coverage period",
    "Each purchase creates a 365-day policy window and a 30-day premium interval tracked in contract storage.",
    COLORS.cyan
  );
  addCard(
    slide5,
    7.0,
    3.8,
    5.3,
    1.35,
    "Overpayment handling",
    "If a user sends too much ETH, purchasePolicy() and payPremium() refund the excess instead of trapping funds.",
    COLORS.teal
  );
  addCard(
    slide5,
    7.0,
    5.4,
    5.3,
    1.35,
    "Why judges care",
    "This is a concrete business model encoded directly in Solidity. The economics are inspectable, repeatable, and testable.",
    COLORS.coral
  );

  const slide6 = pptx.addSlide();
  addBackdrop(slide6, COLORS.teal);
  addSlideNumber(slide6, page++);
  addTitle(
    slide6,
    "Policy lifecycle engine",
    "The policy is not a PDF; it is state that changes through contract calls",
    COLORS.teal
  );
  const lifecycleSteps = [
    ["01", "purchasePolicy()", "Creates policy ID, records holder, activates policy, sets end date and next premium due."],
    ["02", "payPremium()", "Updates total paid, extends end date, refreshes nextPremiumDue, and keeps policy active."],
    ["03", "renewPolicy()", "Reactivates expired policies except cancelled ones by resetting the annual window."],
    ["04", "cancelPolicy()", "Lets the policy holder terminate an active policy from their wallet."],
  ];
  lifecycleSteps.forEach(([n, title, body], index) => {
    const x = 0.82 + index * 3.1;
    slide6.addShape("roundRect", {
      x,
      y: 2.35,
      w: 2.7,
      h: 3.5,
      rectRadius: 0.08,
      line: { color: COLORS.border, pt: 1.1 },
      fill: { color: COLORS.panelAlt },
    });
    slide6.addShape("ellipse", {
      x: x + 0.18,
      y: 2.15,
      w: 0.52,
      h: 0.52,
      line: { color: COLORS.cyan, transparency: 100 },
      fill: { color: COLORS.cyan },
    });
    slide6.addText(n, {
      x: x + 0.29,
      y: 2.3,
      w: 0.28,
      h: 0.12,
      fontFace: "Aptos",
      fontSize: 9,
      bold: true,
      color: COLORS.darkText,
      margin: 0,
      align: "center",
    });
    slide6.addText(title, {
      x: x + 0.18,
      y: 2.78,
      w: 2.3,
      h: 0.45,
      fontFace: "Courier New",
      fontSize: 11,
      bold: true,
      color: COLORS.white,
      margin: 0,
    });
    slide6.addText(body, {
      x: x + 0.18,
      y: 3.35,
      w: 2.28,
      h: 1.95,
      fontFace: "Aptos",
      fontSize: 10,
      color: COLORS.muted,
      margin: 0,
      valign: "top",
    });
  });

  const slide7 = pptx.addSlide();
  addBackdrop(slide7, COLORS.cyan);
  addSlideNumber(slide7, page++);
  addTitle(
    slide7,
    "Claims engine and payout governance",
    "The claim path mixes decentralized state with explicit admin review",
    COLORS.cyan
  );
  addBulletList(
    slide7,
    [
      "fileClaim(policyId, description, claimAmount) requires an existing active policy and blocks claims above the policy coverage amount.",
      "The contract prevents multiple unresolved claims on the same policy by rejecting a new claim while one is still pending.",
      "approveClaim(claimId) is owner-gated and transfers ETH directly from contract balance to the claimant address.",
      "rejectClaim(claimId, reason) writes the rejection reason on-chain, which makes denial logic auditable.",
      "The trust model is transparent: policy ownership is decentralized, while approvals are centralized but fully visible in contract state and events.",
    ],
    0.85,
    2.2,
    7.35,
    4.8,
    15
  );
  addCodePanel(
    slide7,
    8.5,
    2.15,
    3.95,
    4.9,
    "Execution path",
    "require(claim.status == ClaimStatus.Pending)\n" +
      "require(address(this).balance >= claim.claimAmount)\n\n" +
      "claim.status = ClaimStatus.Approved;\n" +
      "claim.resolvedAt = block.timestamp;\n" +
      "payable(claim.claimant).transfer(claim.claimAmount);\n" +
      "emit ClaimApproved(...);"
  );

  const slide8 = pptx.addSlide();
  addBackdrop(slide8, COLORS.blue);
  addSlideNumber(slide8, page++);
  addTitle(
    slide8,
    "Rendered Mermaid: dApp to chain interaction",
    "The presentation now embeds an actual diagram image instead of Mermaid source code",
    COLORS.blue
  );
  slide8.addImage({
    path: diagrams.dappFlow,
    x: 0.8,
    y: 2.05,
    w: 8.1,
    h: 4.75,
  });
  addCard(
    slide8,
    9.2,
    2.2,
    3.2,
    1.25,
    "Identity",
    "msg.sender is derived from the signature and becomes the contract-side user identity.",
    COLORS.cyan
  );
  addCard(
    slide8,
    9.2,
    3.7,
    3.2,
    1.25,
    "Execution",
    "The frontend proposes a transaction. The wallet signs it. The network executes InsurancePolicy.sol.",
    COLORS.teal
  );
  addCard(
    slide8,
    9.2,
    5.2,
    3.2,
    1.25,
    "Outcome",
    "Contract storage and emitted events update the dashboard and drive payout visibility.",
    COLORS.amber
  );

  const slide9 = pptx.addSlide();
  addBackdrop(slide9, COLORS.pink);
  addSlideNumber(slide9, page++);
  addTitle(
    slide9,
    "Rendered Mermaid: wallet and key architecture",
    "This slide explains seed phrases, derivation, hashing, addresses, and signing in chain terminology",
    COLORS.pink
  );
  slide9.addImage({
    path: diagrams.walletFlow,
    x: 0.78,
    y: 2.0,
    w: 7.8,
    h: 4.95,
  });
  addBulletList(
    slide9,
    [
      "BIP-39 mnemonic is backup material, not an on-chain identity.",
      "The private key remains inside the wallet and signs transactions locally.",
      "The visible account is the EOA address obtained from the public key hash.",
      "InsurancePolicy.sol only sees the verified caller address through msg.sender.",
    ],
    8.95,
    2.2,
    3.35,
    4.5,
    14
  );

  const slide10 = pptx.addSlide();
  addBackdrop(slide10, COLORS.violet);
  addSlideNumber(slide10, page++);
  addTitle(
    slide10,
    "Proof that the project works end-to-end",
    "This is not concept art; the repo already includes deployment, frontend integration, and tests",
    COLORS.violet
  );
  addCard(
    slide10,
    0.82,
    2.1,
    4.0,
    2.0,
    "Deployment path",
    "scripts/deploy.js deploys the contract, waits for deployment, then writes the ABI + address into frontend/src/contracts/InsurancePolicy.json.",
    COLORS.cyan
  );
  addCard(
    slide10,
    4.95,
    2.1,
    4.0,
    2.0,
    "Frontend path",
    "WalletContext switches to chainId 31337, instantiates ethers.Contract, and routes users to buy policies, track claims, and access admin functions.",
    COLORS.teal
  );
  addCard(
    slide10,
    9.08,
    2.1,
    3.45,
    2.0,
    "Tested flows",
    "Policy purchase\nPremium validation\nClaim submission\nApproval/rejection\nRenewal and cancellation\nWithdrawal and ownership transfer",
    COLORS.amber
  );
  slide10.addShape("roundRect", {
    x: 0.84,
    y: 4.55,
    w: 11.7,
    h: 1.75,
    rectRadius: 0.08,
    line: { color: COLORS.border, pt: 1.1 },
    fill: { color: COLORS.panelAlt },
  });
  slide10.addText("Live demo sequence", {
    x: 1.05,
    y: 4.8,
    w: 2.3,
    h: 0.25,
    fontFace: "Aptos Display",
    fontSize: 15,
    bold: true,
    color: COLORS.white,
    margin: 0,
  });
  slide10.addText(
    "1. Connect MetaMask\n2. Purchase a policy in ETH\n3. File a claim from the same wallet\n4. Approve it from the owner account\n5. Watch payout move to claimant wallet",
    {
      x: 1.05,
      y: 5.22,
      w: 11.0,
      h: 0.8,
      fontFace: "Aptos",
      fontSize: 14,
      color: COLORS.text,
      margin: 0,
      breakLine: true,
    }
  );

  const slide11 = pptx.addSlide();
  addBackdrop(slide11, COLORS.coral);
  addSlideNumber(slide11, page++);
  addTitle(
    slide11,
    "Why this can win a hackathon",
    "A real-world domain, a believable blockchain advantage, and a demo judges can understand in minutes",
    COLORS.coral
  );
  addCard(
    slide11,
    0.82,
    2.2,
    3.75,
    3.35,
    "Real problem",
    "Insurance is high-friction, documentation-heavy, and trust-sensitive. That makes it an ideal domain for transparent state and verifiable execution.",
    COLORS.coral
  );
  addCard(
    slide11,
    4.82,
    2.2,
    3.75,
    3.35,
    "Real implementation",
    "This repo already includes Solidity rules, wallet-aware frontend flows, a deployment script, emitted events, and behavioral tests instead of just mockups.",
    COLORS.cyan
  );
  addCard(
    slide11,
    8.82,
    2.2,
    3.5,
    3.35,
    "Real Web3 story",
    "Wallet identity, signatures, on-chain state, payable claims, and contract-governed policy logic are central to the product, not bolted on.",
    COLORS.teal
  );
  slide11.addText("ChainShield turns insurance from a black-box institution into a programmable protocol.", {
    x: 0.95,
    y: 6.15,
    w: 11.5,
    h: 0.42,
    fontFace: "Aptos Display",
    fontSize: 19,
    bold: true,
    color: COLORS.white,
    margin: 0,
    align: "center",
  });
}

async function main() {
  ensureDir(OUTPUT_DIR);
  ensureDir(DIAGRAM_DIR);

  writeJson(MERMAID_CONFIG_PATH, {
    theme: "base",
    themeVariables: {
      background: "#08111F",
      primaryColor: "#132740",
      primaryTextColor: "#F5F7FB",
      primaryBorderColor: "#2ED8FF",
      lineColor: "#7DA2C7",
      secondaryColor: "#0F1C30",
      tertiaryColor: "#10243C",
      fontFamily: "Arial",
      clusterBkg: "#0F1C30",
      clusterBorder: "#2ED8FF",
    },
    flowchart: {
      curve: "basis",
      htmlLabels: true,
      nodeSpacing: 35,
      rankSpacing: 45,
      padding: 12,
    },
  });

  writeJson(PUPPETEER_CONFIG_PATH, {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  const dappFlow = renderMermaid(
    "dapp-chain-flow",
    [
      "flowchart LR",
      "  UI[React + ethers.js UI] -->|eth_requestAccounts| MM[MetaMask wallet]",
      "  MM -->|signs tx with private key| TX[Signed transaction]",
      "  TX --> RPC[Hardhat RPC / chainId 31337]",
      "  RPC --> EVM[EVM execution]",
      "  EVM --> SC[InsurancePolicy.sol]",
      "  SC --> MAPS[Mappings: policies, claims, userPolicies]",
      "  SC --> EVENTS[Events: purchase, premium, claim, approval]",
      "  SC --> PAYOUT[ETH payout to claimant wallet]",
      "  classDef ui fill:#132740,stroke:#2ED8FF,color:#F5F7FB,stroke-width:2px;",
      "  classDef wallet fill:#102E2B,stroke:#18D39E,color:#F5F7FB,stroke-width:2px;",
      "  classDef chain fill:#1C2345,stroke:#8B7CFF,color:#F5F7FB,stroke-width:2px;",
      "  classDef result fill:#332414,stroke:#FFC857,color:#F5F7FB,stroke-width:2px;",
      "  class UI,TX ui;",
      "  class MM wallet;",
      "  class RPC,EVM,SC,MAPS,EVENTS chain;",
      "  class PAYOUT result;",
    ].join("\n"),
    1800,
    980
  );

  const walletFlow = renderMermaid(
    "wallet-key-flow",
    [
      "flowchart TD",
      "  M[Mnemonic seed phrase\\nBIP-39] --> S[Master seed]",
      "  S --> HD[HD wallet root]",
      "  HD --> PK[Child private key]",
      "  PK --> PUB[Public key]",
      "  PUB --> HASH[keccak256 hash]",
      "  HASH --> ADDR[EOA address]",
      "  PK --> SIGN[Sign purchasePolicy or fileClaim tx]",
      "  SIGN --> VERIFY[Network verifies signature]",
      "  VERIFY --> MSG[msg.sender inside InsurancePolicy.sol]",
      "  M -. backup only .-> SAFE[Never sent on-chain]",
      "  PK -. local only .-> LOCAL[Stays inside wallet]",
      "  classDef secret fill:#301E36,stroke:#FF4FD8,color:#F5F7FB,stroke-width:2px;",
      "  classDef wallet fill:#102E2B,stroke:#18D39E,color:#F5F7FB,stroke-width:2px;",
      "  classDef chain fill:#132740,stroke:#2ED8FF,color:#F5F7FB,stroke-width:2px;",
      "  classDef note fill:#201B14,stroke:#FFC857,color:#F5F7FB,stroke-width:1.5px,stroke-dasharray: 4 3;",
      "  class M,S,PK secret;",
      "  class HD,PUB,HASH,ADDR,SIGN wallet;",
      "  class VERIFY,MSG chain;",
      "  class SAFE,LOCAL note;",
    ].join("\n"),
    1800,
    1100
  );

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "OpenAI Codex";
  pptx.company = "ChainShield";
  pptx.subject = "Blockchain insurance dApp";
  pptx.title = "ChainShield Hackathon Deck";
  pptx.lang = "en-US";
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
    lang: "en-US",
  };

  buildSlides(pptx, { dappFlow, walletFlow });
  await pptx.writeFile({ fileName: PPTX_PATH });

  console.log(`Built PowerPoint: ${PPTX_PATH}`);
  console.log(`Rendered diagrams: ${dappFlow}, ${walletFlow}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
