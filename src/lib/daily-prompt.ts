/**
 * Codzienne zadanie rysunkowe: ta sama para (temat + ograniczenie) dla
 * wszystkich w danym dniu — bez bazy, wyłącznie z daty. 24 × 25 = 600
 * kombinacji (24 i 25 są względnie pierwsze), czyli ponad rok bez powtórki.
 */
export type Lang = 'pl' | 'en';

const SUBJECTS: [string, string][] = [
  ['Filiżanka na parapecie', 'A cup on a windowsill'],
  ['Stare buty', 'A pair of worn shoes'],
  ['Kot, który udaje, że śpi', 'A cat pretending to sleep'],
  ['Ręka trzymająca coś małego', 'A hand holding something small'],
  ['Latarnia w deszczu', 'A street lamp in the rain'],
  ['Autobus o świcie', 'A bus at dawn'],
  ['Rośliny w doniczkach', 'Potted plants'],
  ['Zapomniany parasol', 'A forgotten umbrella'],
  ['Własny autoportret z pamięci', 'A self-portrait from memory'],
  ['Pies na spacerze', 'A dog on a walk'],
  ['Rynek o pustej godzinie', 'A square at an empty hour'],
  ['Książki piętrzące się na stole', 'Books piled on a table'],
  ['Okno sąsiada naprzeciwko', 'The window across the street'],
  ['Zimowe drzewo', 'A winter tree'],
  ['Słoik z czymś w środku', 'A jar with something inside'],
  ['Dwie osoby rozmawiające w tramwaju', 'Two people talking on a tram'],
  ['Schody prowadzące w nieznane', 'Stairs leading somewhere unknown'],
  ['Kuchnia po obiedzie', 'A kitchen after dinner'],
  ['Ptak na przewodach', 'A bird on a wire'],
  ['Rower oparty o ścianę', 'A bicycle leaning on a wall'],
  ['Lampa i jej cień', 'A lamp and its shadow'],
  ['Mała rzecz z dzieciństwa', 'A small object from childhood'],
  ['Twarz we wnętrzu dłoni', 'A face resting in a palm'],
  ['Most we mgle', 'A bridge in fog'],
];

const TWISTS: [string, string][] = [
  ['Użyj tylko trzech wartości tonalnych.', 'Use only three tonal values.'],
  ['Nie odrywaj ołówka od kartki (kontur ciągły).', 'Do not lift your pencil (continuous line).'],
  ['Rysuj niedominującą ręką.', 'Draw with your non-dominant hand.'],
  ['Zacznij od cienia, nie od konturu.', 'Start from the shadow, not the outline.'],
  ['Maksymalnie 20 kresek.', 'At most 20 strokes.'],
  ['Zamknij oczy na pierwszą minutę.', 'Close your eyes for the first minute.'],
  ['Tylko proste linie, żadnych łuków.', 'Straight lines only, no curves.'],
  ['Jedna mocna plama koloru, reszta w szarościach.', 'One bold patch of colour, the rest in greys.'],
  ['Zrób go tak małego, żeby zmieścił się w pudełku zapałek.', 'Make it small enough to fit a matchbox.'],
  ['Wypełnij całą kartkę, do krawędzi.', 'Fill the whole page, edge to edge.'],
  ['Najpierw proporcje, detale na końcu.', 'Proportions first, details last.'],
  ['Pokaż światło, nie przedmiot.', 'Draw the light, not the object.'],
  ['Zmień perspektywę: patrz z dołu.', 'Change the viewpoint: look from below.'],
  ['Użyj tylko tego, co masz pod ręką.', 'Use only what you have at hand.'],
  ['Dorysuj jedną rzecz, której tam nie ma.', 'Add one thing that is not really there.'],
  ['Narysuj to z jednego kroku dalej, niż zwykle.', 'Draw it from one step further back than usual.'],
  ['Pomiń wszystko, co jest pośrodku.', 'Leave out everything in the middle.'],
  ['Cieniuj tylko kreską prostopadłą do konturu.', 'Shade only with strokes across the contour.'],
  ['Skończ w 5 minut i nie poprawiaj.', 'Finish in 5 minutes and do not fix anything.'],
  ['Zacznij od najciemniejszego miejsca.', 'Start from the darkest spot.'],
  ['Narysuj negatywową przestrzeń wokół.', 'Draw the negative space around it.'],
  ['Zrób to dwoma narzędziami, nie więcej.', 'Use two tools, no more.'],
  ['Przesadź jedną cechę dwukrotnie.', 'Exaggerate one feature twofold.'],
  ['Niech jedna krawędź będzie tylko sugestią.', 'Let one edge be only a suggestion.'],
  ['Pokaż fakturę, nie kształt.', 'Show the texture, not the shape.'],

];

/** Numer dnia (UTC), żeby ten sam dzień dawał to samo zadanie na całym świecie. */
export function dayNumber(d: Date): number {
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 864e5);
}

export function dailyPrompt(d: Date, lang: Lang): { subject: string; twist: string; n: number } {
  const n = dayNumber(d);
  const i = lang === 'pl' ? 0 : 1;
  // krok 7 jest względnie pierwszy z 25, więc ograniczenie nie „przykleja się" do tematu
  return {
    subject: SUBJECTS[n % SUBJECTS.length][i],
    twist: TWISTS[(n * 7) % TWISTS.length][i],
    n,
  };
}

// One full cycle of distinct exercises, including today.
export const PROMPT_WINDOW = 600;
export const promptDate = (day: number) => new Date(day * 86400000).toISOString().slice(0, 10);

export function selectedPromptDay(value: string | string[] | undefined, today: number) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const day = dayNumber(new Date(value));
  return day <= today && day > today - PROMPT_WINDOW && promptDate(day) === value ? day : today;
}
