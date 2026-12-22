/**
 * One public-domain artwork for each of the 24 daily subjects, in the same
 * order as SUBJECTS in daily-prompt.ts. Files live in /public/prompts.
 */
export interface PromptArt {
  src: string;
  w: number;
  h: number;
  /** museum's own title */
  title: string;
  /** null = the museum lists no known artist */
  artist: string | null;
  year: string;
  source: string;
  url: string;
}

const MET = 'The Met';
const CMA = 'Cleveland Museum of Art';
const met = (id: number) =>
  `https://www.metmuseum.org/art/collection/search/${id}`;
const cma = (id: string) => `https://clevelandart.org/art/${id}`;
const commons = (file: string) =>
  `https://commons.wikimedia.org/wiki/File:${file}`;

type Row = [
  w: number,
  h: number,
  title: string,
  artist: string | null,
  year: string,
  source: string,
  url: string,
];

const ROWS: Row[] = [
  [
    783,
    1100,
    'The Cup of Tea',
    'Mary Cassatt',
    'c. 1880',
    MET,
    commons('Mary_Cassatt_-_The_Cup_of_Tea_-_MMA_22.16.17.jpg'),
  ],
  [1100, 920, 'Shoes', 'Vincent van Gogh', '1888', MET, met(436533)],
  [705, 1100, 'Cat and Butterfly', 'Min Zhen', '1788', CMA, cma('1985.71.5')],
  [
    836,
    1100,
    'Study of Hands',
    'Jean-Auguste-Dominique Ingres',
    '1842',
    CMA,
    cma('2003.37'),
  ],
  [
    1100,
    833,
    'Street at Evening in the Rain',
    'Pierre Bonnard',
    '1899',
    CMA,
    cma('1948.156.11'),
  ],
  [814, 1100, 'In the Omnibus', 'Mary Cassatt', '1890–91', CMA, cma('1941.71')],
  [
    1100,
    873,
    'Still Life with Apples and a Pot of Primroses',
    'Paul Cézanne',
    'c. 1890',
    MET,
    met(435882),
  ],
  [
    762,
    1100,
    'Rain and Umbrella',
    'Félix Hilaire Buhot',
    'c. 1875',
    CMA,
    cma('1920.705'),
  ],
  [
    884,
    1100,
    'Self-Portrait with a Straw Hat',
    'Vincent van Gogh',
    '1887',
    MET,
    met(436532),
  ],
  [777, 1100, 'Dog Walker', null, '1830s', CMA, cma('1992.143')],
  [
    1100,
    628,
    'Piazza San Marco, Venice',
    'Bernardo Bellotto',
    'c. 1740',
    CMA,
    cma('1962.169'),
  ],
  [
    1100,
    620,
    'Books and Scholars’ Accoutrements',
    'Yi Taek-gyun',
    '1800s',
    CMA,
    cma('2011.37'),
  ],
  [
    780,
    1100,
    'A View of Naples through a Window',
    'Franz Ludwig Catel',
    '1824',
    CMA,
    cma('1994.198'),
  ],
  [
    1100,
    950,
    'Winter Trees Reflected in a Pond',
    'William Henry Fox Talbot',
    '1841–42',
    CMA,
    cma('2006.4'),
  ],
  [1100, 872, 'Irises', 'Vincent van Gogh', '1890', MET, met(436528)],
  [
    1100,
    642,
    'Interior of an Omnibus',
    'Honoré Daumier',
    '1864',
    CMA,
    cma('1921.1492'),
  ],
  [
    731,
    1100,
    'Vaulted Staircase',
    'Hubert Robert',
    'c. 1770–79',
    CMA,
    cma('1926.504'),
  ],
  [
    1100,
    866,
    'Kitchen Utensils with Leeks, Fish, and Eggs',
    'Jean-Siméon Chardin',
    'c. 1734',
    CMA,
    cma('1980.37'),
  ],
  [
    1100,
    955,
    'Swallow on Flowering Peach Branch',
    null,
    '1368–1644',
    CMA,
    cma('1941.287'),
  ],
  [
    1100,
    772,
    'La Chaîne Simpson',
    'Henri de Toulouse-Lautrec',
    '1896',
    'Wikimedia Commons',
    commons('La_Chaîne_Simpson,_by_Henri_de_Toulouse-Lautrec.jpg'),
  ],
  [
    890,
    1100,
    'A Scientist Seated at a Desk by Candlelight',
    'Anna Dorothea Therbusch',
    '1755',
    CMA,
    cma('2023.1'),
  ],
  [
    1100,
    822,
    'Two Dolls or Puppets Sitting on Cushions',
    'Henri Joseph Harpignies',
    'c. 1870–80',
    CMA,
    cma('2018.1061'),
  ],
  [
    874,
    1100,
    "L'Arlésienne: Madame Joseph-Michel Ginoux",
    'Vincent van Gogh',
    '1888–89',
    MET,
    met(436529),
  ],
  [
    1100,
    681,
    'Old Battersea Bridge',
    'James McNeill Whistler',
    '1879–86',
    CMA,
    cma('1956.649'),
  ],
];

export const PROMPT_ART: PromptArt[] = ROWS.map(
  ([w, h, title, artist, year, source, url], i) => ({
    src: `/prompts/${String(i).padStart(2, '0')}.webp`,
    w,
    h,
    title,
    artist,
    year,
    source,
    url,
  })
);

export const promptArt = (day: number): PromptArt =>
  PROMPT_ART[day % PROMPT_ART.length];
