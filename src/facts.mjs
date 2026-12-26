// Every fact on the profile, in one place. Each is copied word for word from the portfolio (tian7k.github.io,
// kept in a private repository until it launches); the comment names the page it came from. Change a fact
// there first, then here, then run: node src/build.mjs

export const site = { live: false, url: 'https://tian7k.github.io/' };  // ADR-037: the site is not public yet

export const person = {
  name: ['John Christian', 'Umadhay'],
  kicker: 'CYBERSECURITY & DATA PRIVACY',
  lines: ['BSIT Cybersecurity student at Mapúa MCL', 'Graduating January 2027 · Laguna, Philippines'],  // index.html
};

export const links = {
  linkedin: 'https://www.linkedin.com/in/john-christian-umadhay-0997743a6',
  email: 'john.umadhay123@gmail.com',
};

export const about = [
  // index.html, About
  "I finish my BSIT in cybersecurity at Mapúa MCL in January 2027, and I'm a Technology Consulting Intern in Cybersecurity & Data Privacy at KPMG in the Philippines.",
  // John's own line on this profile (commit 3fb1c46)
  'I built a **mobile app with Flutter and Firebase**, with security designed in from the start, turning a real household problem into an app people actually use as a Capstone Project.',
];

// The terminal in the header. Wide cards set label and value side by side; narrow ones put the value under it.
// index.html project cards: "726 security-rules tests. Used at home by 34 adults, who rated it 3.65 out of 4";
// "the keyword found in 240 of 240 tests". smart-flood.html: "so the bridge warns people even with the network down".
// The first line of each says what the project is (John's ask, 2026-12-24). kinsync.html: "Tasks, lists and bill
// details have to reach every family phone in real time"; "It encrypts the family's documents and photos on the
// phone" (the vault only: tasks and bill amounts stay readable). reflex-cipher.html: "Five classical layers stacked
// into one cipher". The flood app has no notification: it asks the server every 2 s while open (MainActivity.kt).
export const proof = [
  { label: 'KinSync', short: 'KinSync', values: ['real-time family sync', 'on-device AES-256-GCM vault', '726 security-rules tests', '34 adults rated it 3.65 of 4'] },
  { label: 'Reflex Cipher', short: 'Reflex', values: ['5-layer stacked cipher', 'keyword found in 240 of 240'] },
  { label: 'Smart Flood', short: 'Flood', values: ['app tracks the river live', 'warns with the network down'] },
];

export const kinsync = {
  kicker: 'CAPSTONE · FLUTTER · FIREBASE · 2026',
  title: 'KinSync',
  lede: 'Family coordination app with on-device encryption and role-based access control',  // index.html card
  points: [
    { icon: 'shield', text: '726 security-rules tests' },  // index.html card
    { icon: 'people', text: 'Used at home by 34 adults, who rated it 3.65 out of 4' },  // index.html card
    { icon: 'check', text: 'A MobSF scan and an OWASP Mobile Top 10 review' },  // index.html About
  ],
  // kinsync.html: "The phone encrypts each document, its title and the fields read from it before upload";
  // "so Firebase stores them only as ciphertext". The vault screenshot shows this sample card.
  vault: { plainLabel: 'On the phone', plain: 'Vaccination card', cipherLabel: 'What Firebase stores', algo: 'AES-256-GCM' },
  shots: [{ file: 'kinsync-home.webp', alt: 'Home' }, { file: 'kinsync-vault.webp', alt: 'Vault' }],
  keywords: 'Flutter · Firebase · Firestore security rules · AES-256-GCM · role-based access control · MobSF · OWASP Mobile Top 10',
};

export const reflex = {
  kicker: 'PYTHON · CRYPTOGRAPHY · 2026',
  title: 'Reflex Cipher',
  // reflex-cipher.html, the opening line
  lede: 'Five classical layers stacked into one cipher, then measured: does stacking them make the ciphertext look random? It does, and it still breaks.',
  points: [
    { icon: 'target', text: 'The attack found the keyword 240 times out of 240, from the ciphertext alone.' },  // How it breaks
    { icon: 'list', text: 'It left at most 6 keywords to try, the right one always among them.' },  // How it breaks
  ],
  // reflex-cipher.html, "The paper's worked example: HELLO, keyword CAT, IV 10110010."
  layers: [
    ['Plaintext', 'HELLO'], ['1  Mirror', 'SVOOL'], ['2  Caesar +24', 'QTMMJ'], ['3  Transposition', 'TJQMM'],
    ['4  Symbols', '+]&%%'], ['5  Keyed CBC', 'DA C6 B4 D2 B6'],
  ],
  example: "The paper's worked example: HELLO, keyword CAT, IV 10110010.",
  stamp: 'BROKEN · 240 OF 240',
  keywords: 'Python · classical cryptography · cryptanalysis · benchmarking',
};

export const flood = {
  kicker: 'IOT · ARDUINO · ESP8266 · 2025',
  title: 'Smart Flood Monitor',
  // smart-flood.html, the opening lines
  lede: 'A flood warning model for a bridge in Santa Rosa, Laguna. As the river rises, a sensor under the bridge turns on warning lights and a buzzer, and an Android app shows the level.',
  points: [
    { icon: 'chip', text: 'The Arduino Uno runs FreeRTOS and reads the water sensor every 0.1 s' },  // How it works
    { icon: 'bell', text: 'The bridge warns people even with the network down' },  // How it works
    { icon: 'phone', text: 'Wemos D1 R1 (ESP8266), PHP and MySQL, Kotlin with Jetpack Compose' },  // the page's Hardware and Software lines
  ],
  // smart-flood.html: "LOW below 200, MED from 200 and HIGH from 330 (on its 0 to 1023 scale)"
  levels: [['LOW', 'below 200'], ['MED', 'from 200'], ['HIGH', 'from 330']],
  // Rendered from the page's own 3D model, in the portfolio: node tools/flood/render.mjs clip <this repo>/src/media
  clip: {
    file: 'flood-clip.avif', still: 'flood-still.avif', w: 360, h: 246, note: "A 3D drawing; the phone's shake is drawn in.",
    alt: "A 3D drawing of the model: the water rises, the warning light goes from green to red, and the app on a phone turns red and shakes. The shake is drawn in.",
  },
  photo: { file: 'flood-model.webp', label: 'The real model', scale: 'Sensor, 0 to 1023', alt: 'A photo of the real model: a popsicle-stick bridge over a tub of water.' },
  keywords: 'Arduino Uno · FreeRTOS · Wemos D1 R1 (ESP8266) · PHP · MySQL · Kotlin · Jetpack Compose',
};

// kinsync.html, "Who can do what", word for word. `by` says where the check runs (ADR-064): the rules on the server,
// or the app for a new phone.
export const access = {
  kicker: 'KINSYNC · ACCESS CONTROL',
  title: 'Who can do what',
  intro: "KinSync's access control, identity and access management (IAM) at the size of a family: who each person is, what their role allows, and how access starts and ends.",
  rows: [
    { icon: 'people', title: 'Two roles', by: 'server', text: 'A Head of the family gives tasks and verifies them. A member acknowledges and submits them. The rules refuse the wrong role or a skipped stage.' },
    { icon: 'key', title: 'Joining', by: 'server', text: "Each member's phone makes its own key pair. A Head's phone then seals a copy of the family key for it, and the rules refuse that write from anyone else." },
    { icon: 'folder', title: 'Private folders', by: 'server', text: 'Only the members a folder names, and the Heads, may read it. The family shares one key, so the rules enforce this, not the encryption.' },
    { icon: 'phone', title: 'A new phone', by: 'app', text: "The app asks for the family's recovery code, or for a Head to approve the phone. The account password alone does not decrypt the vault." },
    { icon: 'exit', title: 'Leaving', by: 'server', text: "When a Head removes a member, the rules end that member's access at the server. A document they already downloaded stays with them." },
  ],
  tags: { server: 'SERVER RULES', app: 'IN THE APP' },
  footer: "The 726 security-rules tests cover the server's part.",
};

// index.html, Tech stack, in its order. The second item names the portfolio's icon (src/stack-icons.svg).
export const stack = [
  ['Security', [['Firebase Security Rules', 'firebase'], ['OWASP Mobile Top 10', 'shield'], ['MobSF', 'phone'], ['AES-256-GCM', 'lock'],
    ['X25519', 'key'], ['Argon2id', 'hash'], ['Kali Linux', 'kalilinux'], ['Cisco CLI', 'cisco'], ['Packet Tracer', 'cisco']]],
  ['Languages', [['Python', 'python'], ['Java', 'openjdk'], ['Dart', 'dart'], ['C#', 'csharp'], ['C++', 'cplusplus'],
    ['JavaScript', 'javascript'], ['PHP', 'php'], ['PowerShell', 'prompt']]],
  ['Build', [['Flutter', 'flutter'], ['Android Studio', 'androidstudio'], ['ASP.NET', 'dotnet'], ['REST APIs', 'braces'], ['HTML', 'html5'], ['CSS', 'css']]],
  ['Data and cloud', [['Firebase', 'firebase'], ['MySQL', 'mysql'], ['PostgreSQL', 'postgresql'], ['Oracle SQL', 'database'], ['Google Cloud', 'googlecloud']]],
  ['Tools', [['Git', 'git'], ['Postman', 'postman'], ['Figma', 'figma'], ['Power BI', 'bars'], ['Tableau', 'chart']]],
];
