import type { CatalogGroup } from '@/lib/catalog-types'

/**
 * Stand-in data for the dev harness only. Shapes match what the service
 * worker returns from Firestore / prompts-server.
 */

const tile = (title: string, seed: string) => ({
  title,
  image: `https://picsum.photos/seed/${seed}/240/240`,
})

export const FILTER_GROUPS: CatalogGroup[] = [
  {
    title: 'Art styles',
    subtitle: 'Movements and mediums',
    data: [
      tile('Art Nouveau', 'nouveau'),
      tile('Bauhaus', 'bauhaus'),
      tile('Brutalism', 'brutal'),
      tile('Cyberpunk', 'cyber'),
      tile('Impressionism', 'impress'),
      tile('Ukiyo-e', 'ukiyo'),
    ],
  },
  {
    title: 'Lighting',
    data: [
      tile('Golden hour', 'golden'),
      tile('Rim lighting', 'rim'),
      tile('Volumetric', 'volume'),
      tile('Neon glow', 'neon'),
    ],
  },
  {
    title: 'Camera',
    data: [
      tile('35mm', 'film35'),
      tile('Macro', 'macro'),
      tile('Wide angle', 'wide'),
    ],
  },
]

export const TEMPLATE_GROUPS: CatalogGroup[] = [
  {
    title: 'Portraits',
    data: [
      { ...tile('Studio headshot', 'head'), prompt: 'studio headshot, softbox key light, shallow depth of field' },
      { ...tile('Editorial', 'edit'), prompt: 'editorial fashion portrait, high contrast, magazine cover' },
    ],
  },
  {
    title: 'Landscape',
    data: [
      { ...tile('Alpine dawn', 'alpine'), prompt: 'alpine valley at dawn, low mist, long exposure' },
      { ...tile('Coastal', 'coast'), prompt: 'rugged coastline, stormy sky, dramatic waves' },
      { ...tile('Desert', 'desert'), prompt: 'desert dunes, raking light, minimal composition' },
    ],
  },
]

export const HISTORY = [
  {
    prompt:
      'alpine valley at dawn, low mist, long exposure, Impressionism::1.4 --ar 16:9',
    time: '2026-08-03T09:12:00.000Z',
  },
  {
    prompt: 'studio headshot, softbox key light, Rim lighting --no harsh shadows',
    time: '2026-08-02T18:40:00.000Z',
  },
]

export const ACCOUNT = {
  session: {
    uid: 'dev-user',
    email: 'dev@promptsgenii.test',
    displayName: 'Dev User',
    photoUrl: '',
    idToken: 'dev',
    refreshToken: 'dev',
    expiresAt: Date.now() + 3_600_000,
  },
  paid: true,
  licensed: false,
}

const PROMPT_TEXTS = [
  'a lone lighthouse on a basalt cliff, storm light, long exposure, 35mm',
  'brutalist concrete cathedral interior, volumetric god rays, wide angle',
  'still life of citrus and glass, hard raking light, hasselblad, editorial',
  'neon-soaked alley after rain, reflections, cyberpunk, anamorphic flare',
  'alpine ridge at first light, low cloud inversion, ultra detailed',
  'portrait of a watchmaker, single window key light, 85mm, film grain',
  'abstract liquid metal forms, studio softbox, octane render',
  'desert highway vanishing point, heat haze, kodak portra',
]

export const PROMPTS = PROMPT_TEXTS.map((prompt, i) => ({
  _id: `p${i}`,
  prompt,
  url: `https://picsum.photos/seed/prompt${i}/600/${520 + (i % 4) * 90}`,
  cloudinaryUrl: `https://picsum.photos/seed/prompt${i}/600/${520 + (i % 4) * 90}`,
  username: ['ada', 'grace', 'linus', 'margaret'][i % 4],
  tags: ['photography', 'lighting', 'cinematic'].slice(0, (i % 3) + 1),
}))

export const MAGAZINES = Array.from({ length: 6 }, (_, i) => ({
  _id: `m${i}`,
  title: `Issue ${i + 1} — Light & Form`,
  images: [`https://picsum.photos/seed/mag${i}/400/520`],
}))

export const LICENSE_STATE: {
  plans: { type: string; licenseKey: string; maxUsers?: number }[]
  seats: {
    email: string
    licenseKey?: string
    plan?: string
    activate?: boolean
    name?: string
    uid?: string
    createdAt?: string
  }[]
} = {
  plans: [
    { type: 'T2', licenseKey: 'HCDQKE898P80R0SNPVYWW7L8NE', maxUsers: 5 },
    { type: 'T3', licenseKey: 'HELLLO', maxUsers: 10 },
    { type: 'T3_1', licenseKey: '4GWQE6CGTZVZ7MOY000ULIOCUW', maxUsers: 10 },
    { type: 'T1_1', licenseKey: 'WD903J6Q99G1M8FA72PZARYPMZ', maxUsers: 1 },
    { type: 'T1_2', licenseKey: 'O4NM0XIMXO2T9W1TM94IY85FGL', maxUsers: 1 },
  ],
  seats: [
    {
      name: 'Warner',
      email: 'warner890@gmail.com',
      licenseKey: 'HCDQKE898P80R0SNPVYWW7L8NE',
      activate: false,
      createdAt: '2024-04-18',
    },
    {
      name: 'Maxwell',
      email: 'maxwell987@gmail.com',
      licenseKey: 'HCDQKE898P80R0SNPVYWW7L8NE',
      activate: true,
      createdAt: '2024-04-18',
    },
    {
      name: 'Smith',
      email: 'balochdanish2020@gmail.com',
      licenseKey: 'HCDQKE898P80R0SNPVYWW7L8NE',
      activate: true,
      createdAt: '2024-04-18',
    },
    {
      name: 'Danish',
      email: 'john@gmail.com',
      licenseKey: 'HCDQKE898P80R0SNPVYWW7L8NE',
      activate: true,
      createdAt: '2024-04-17',
      uid: '8822c664-909c-4f59-8d38-d58adfab6382',
    },
  ],
}

export const TAGS = [
  ['portrait', 42], ['landscape', 31], ['cinematic', 58], ['3d render', 12],
  ['watercolour', 8], ['product', 24], ['isometric', 15], ['neon', 19],
  ['minimal', 27], ['vintage', 11], ['macro', 6], ['architecture', 36],
  ['character', 22], ['logo', 17], ['poster', 9],
].map(([name, n]) => ({
  name: name as string,
  promptIds: Array.from({ length: n as number }, (_, i) => ({ _id: `${name}-${i}` })),
}))
