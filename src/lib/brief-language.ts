import { worldLanguage, type WorldLanguage } from './world/language';

export type BriefLanguage = WorldLanguage;
export const briefLanguage = worldLanguage;

export function briefLink(path: '/' | '/world', lang: BriefLanguage, demo = '') {
  const params = new URLSearchParams();
  if (path === '/' && demo) params.set('demo', demo);
  if (lang === 'pl') params.set('lang', lang);
  const query = params.toString();
  return path + (query ? '?' + query : '');
}

export const polishExample = 'Mam 45 minut w sobotę rano w okolicy Rynku Głównego w Krakowie. Chcę zostać najwyżej pięć minut pieszo od Rynku. Nagram nastrojowy krótki film o budzącym się mieście. Pokaż mi kadr, który inni mijają.';
export const polishCoastExample = 'Mam 60 minut w Krynicy Morskiej, łącznie z powrotem. Chcę zostać najwyżej dziesięć minut pieszo od startu. Nagram spokojny film z ziemi o sosnach, piasku i wodzie.';
export const polishSailExample = 'Najpierw pokaż fakturę czerwonego żagla na trawie, a potem odsłoń jego kształt w krajobrazie.';
export const exactBrief = (text: string) => text.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();

const copy = {
  starting: ["Loading local tools. Planning requires JavaScript.", "Ładowanie narzędzi. Do planowania potrzebny jest JavaScript."],
  proposalTitle: ["Check recognised fields","Sprawdź rozpoznane pola"],
  proposalInfo: ["These short phrases suggest settings for a built-in ground example. Dates, hours, location rules and access are not inferred.","Te krótkie zwroty proponują ustawienia gotowego przykładu ujęć z ziemi. Nie ustalamy daty, godzin, zasad ani dostępu."],
  useGroundFields: ["Apply recognised fields","Zastosuj rozpoznane pola"],
  keepGroundFields: ["Keep my current fields","Zachowaj moje obecne pola"],
  proposalField: ["{field}: {value} (unchanged)","{field}: {value} (bez zmian)"],
  proposalMode: ["Capture mode","Tryb zdjęć"],
  proposalAerial: ["Aerial shots","Ujęcia z drona"],
  proposalGround: ["Ground shots only","Tylko ujęcia z ziemi"],
  promptHelp: ["Examples of recognised wording","Przykłady rozpoznawanych zwrotów"],
  promptExample: ["Kraków; I have 45 minutes; within 5 minutes on foot; ground shots only; quiet mood; including return","Kraków; mam 45 minut; do 5 minut pieszo; ujęcia z ziemi; spokojny klimat; z powrotem"],
  promptScope: ["Use a built-in start (Kraków or Krynica Morska), short clauses and whole minutes. Separate clauses with semicolons or new lines. Each setting can appear once. Other wording stays in your notes.","Użyj gotowego startu (Kraków lub Krynica Morska), krótkich zwrotów i pełnych minut. Oddziel zwroty średnikiem albo nowym wierszem. Każde ustawienie wpisz tylko raz. Inny tekst zachowamy w notatkach."],
  heading: ["What would you like to capture","Co chcesz sfilmować"],
  describe: ["Describe it","Opisz pomysł"],
  preferences: ["Choose preferences","Ustaw preferencje"],
  brief: ["Your brief","Twój opis"],
  tryExample: ["Try this example","Wypróbuj przykład"],
  confirmChanges: ["Use the new values?","Użyć nowych wartości?"],
  keepCurrent: ["Keep current","Zachowaj obecne"],
  useProposed: ["Use proposed","Użyj proponowanych"],
  mood: ["Mood","Nastrój"],
  subject: ["Subject","Temat"],
  equipment: ["Equipment","Sprzęt"],
  phoneOrCamera: ["Phone or camera","Telefon lub aparat"],
  phone: ["Phone","Telefon"],
  camera: ["Camera","Aparat"],
  chooseStart: ["Choose a start","Wybierz punkt startowy"],
  start: ["Start","Punkt startowy"],
  deviceLocation: ["Use my location","Użyj mojej lokalizacji"],
  devicePrivacy: ["Checks for a nearby example only. Coordinates stay on this device.","Sprawdzamy tylko, czy w pobliżu jest gotowy przykład. Współrzędne nie opuszczają tego urządzenia."],
  local: ["local","czasu lokalnego"],
  date: ["Date","Data"],
  startTime: ["Start time","Godzina rozpoczęcia"],
  endTime: ["End time","Godzina zakończenia"],
  mappedTime: ["Europe/Warsaw · same-day starts and deadlines. Sunlight estimates cannot see local shade or weather.","Europe/Warsaw · początek i koniec tego samego dnia. Szacunki światła nie uwzględniają miejscowego cienia ani pogody."],
  fixtureTime: ["Europe/Warsaw · simulated outing from 08:00 to 08:45 on 19 December 2026.","Europe/Warsaw · przykładowe wyjście 19 grudnia 2026 r., od 08:00 do 08:45."],
  within: ["Within {n} min on foot","Do {n} min pieszo"],
  fromStart: ["from start","od startu"],
  walkLimit: ["Walking limit (min)","Limit dojścia (min)"],
  walkHelp: ["One-way walk from the start to each stop separately.","Limit dotyczy dojścia od startu do każdego punktu z osobna, w jedną stronę."],
  totalTime: ["{n} min total","Łącznie {n} min"],
  inclReturn: ["including return","w tym powrót"],
  oneWay: ["one way","bez powrotu"],
  targetSuffix: [" · {n}s film"," · film {n} s"],
  availableTime: ["Time available (min)","Dostępny czas (min)"],
  includeReturn: ["Include return","Uwzględnij powrót"],
  lastStop: ["End at the final filming stop of the chosen idea.","Zakończ wyjście w ostatnim punkcie zdjęciowym wybranego pomysłu."],
  filmLength: ["Finished film length (seconds)","Długość gotowego filmu (s)"],
  exampleLength: ["Examples cover 15 seconds or 30 seconds for the arch.","Przykłady trwają 15 sekund, a przykład z łukiem także 30 sekund."],
  hidden: ["Hidden Gems","Mniej oczywiste kadry"],
  hiddenHelp: ["Show an angle tip for each sample idea.","Pokaż podpowiedź kadru przy każdym przykładowym pomyśle."],
  aerial: ["Include aerial shots","Uwzględnij ujęcia z drona"],
  useMini: ["Use my Mini 3 Pro","Użyj mojego Mini 3 Pro"],
  aerialFictionOnly: ["Aerial studies are only available at the fictional field.","Warianty ujęć z drona są dostępne tylko na fikcyjnym polu."],
  useField: ["Use fictional field","Użyj fikcyjnego pola"],
  drone: ["Drone","Dron"],
  generic: ["Generic","Model ogólny"],
  otherModel: ["Other model (optional)","Inny model (opcjonalnie)"],
  genericInfo: ["Generic · recording formats, tracking and sensing unconfirmed. Assisted modes unavailable.","Model ogólny: nie potwierdzono formatów nagrywania, śledzenia ani działania czujników. Brak trybów wspomaganych."],
  shotStyle: ["Shot style","Sposób wykonania ujęcia"],
  manual: ["Manual","Ręcznie"],
  assisted: ["Partly autonomous","Z użyciem trybu wspomaganego"],
  pilotControls: ["You start and supervise each shot in your drone app.","Każde ujęcie uruchamiasz i nadzorujesz w aplikacji drona."],
  simulatedFeatures: ["Features · simulated profile","Funkcje profilu przykładowego"],
  miniProfile: ["Supported in this example · DJI Fly, MP4, 16:9 landscape, 4K at 30 fps. Subject recognition is unconfirmed. No sideways obstacle detection during QuickShots.","W tym przykładzie: DJI Fly, MP4, poziomy kadr 16:9, 4K przy 30 kl./s. Nie potwierdzono rozpoznawania obiektu. Tryb QuickShots nie wykrywa przeszkód po bokach."],
  dronie: ["Dronie · distance","Dronie · odległość"],
  circle: ["Circle · direction","Circle · kierunek"],
  otherModes: ["Other moves unconfirmed for this story. App and firmware limits require pilot review.","Inne manewry nie zostały potwierdzone dla tego pomysłu. Pilot musi sprawdzić ograniczenia aplikacji i oprogramowania drona."],
  djiManual: ["DJI manual v1.6 · p. 25","Instrukcja DJI v1.6, s. 25 (po angielsku)"],
  profileDate: ["Example profile dated 18 Dec 2026.","Profil przykładowy z 18 grudnia 2026 r."],
  batteryType: ["Battery type","Typ akumulatora"],
  unknown: ["Unknown","Nieznany"],
  standard: ["Standard","Standardowy"],
  other: ["Other","Inny"],
  batteryCount: ["Usable packs","Liczba dostępnych akumulatorów"],
  oneBattery: ["One continuous sequence on one pack. Values below are estimates in minutes, never recommended margins.","Jedna nieprzerwana sekwencja na jednym akumulatorze. Poniższe wartości to szacunki w minutach, a nie zalecane zapasy."],
  batteryTime: ["Flight time per battery before reserve","Czas lotu na jednym akumulatorze przed odjęciem zapasu"],
  flightUnknown: ["Flight time unknown","Nieznany czas lotu"],
  reserve: ["Reserve","Zapas"],
  recovery: ["Recovery","Czas na powrót i lądowanie"],
  intendedFlight: ["Intended flight including recovery","Planowany czas lotu z powrotem i lądowaniem"],
  useDisplayed: ["Use displayed sample","Użyj wyświetlonego przykładu"],
  editWording: ["Edit wording","Zmień treść opisu"],
  findShots: ["Find shots","Znajdź ujęcia"],
  sampleLimit: ["Local examples only. Check the fields before continuing. Other wording is kept as creative notes.","Tylko gotowe przykłady z lokalnego atlasu. Przed przejściem dalej sprawdź pola. Własny opis zachowujemy jako notatkę."],
  aerialGeneric: ["Generic profile · no assumed flight time.","Profil ogólny: nie zakładamy żadnego czasu lotu."],
  groundCleared: ["Ground shots only. Aircraft settings cleared.","Tylko ujęcia z ziemi. Ustawienia drona zostały wyczyszczone."],
  profileChanged: ["Profile changed. Flight estimates and shot style reset.","Profil zmieniony. Szacunki lotu i sposób wykonania ujęć wróciły do ustawień początkowych."],
  locationUnavailable: ["Location unavailable. Search by place instead. Your brief is unchanged.","Nie udało się ustalić położenia. Wyszukaj miejsce. Twój opis pozostał bez zmian."],
  locating: ["Checking location on this device…","Sprawdzamy położenie na tym urządzeniu…"],
  nearKrakow: ["Near Kraków. Select Rynek Główny to use the example start.","Jesteś w pobliżu Krakowa. Wybierz Rynek Główny, by skorzystać z przykładu."],
  nearCoast: ["Near Krynica Morska. Select the Wejście 24 example start; this does not route from your device.","Jesteś w pobliżu Krynicy Morskiej. Wybierz przykładowy start przy Wejściu 24. Nie wyznaczamy dojścia od Twojej lokalizacji."],
  noNearby: ["No nearby fixture. Choose a sample location instead.","Nie ma przykładu w pobliżu. Wybierz jedną z gotowych lokalizacji."],
  resolveChanges: ["Resolve the proposed changes before continuing.","Rozstrzygnij proponowane zmiany przed przejściem dalej."],
  supportedStart: ["Choose a supported start: Rynek Główny, Krynica Morska (Wejście 24), or the fictional field.","Wybierz jeden z punktów startowych: Rynek Główny, Krynica Morska (Wejście 24) lub fikcyjne pole."],
  mappedField: ["Mapped walks are available at Rynek Główny and Krynica Morska. For the fictional field, choose a separate sample.","Trasy z mapy są dostępne na Rynku Głównym i w Krynicy Morskiej. Dla fikcyjnego pola wybierz osobny przykład."],
  warsawWindow: ["Choose a valid same-day Warsaw window (2000–2099). Start and end must exist once; avoid the repeated or skipped hour when clocks change.","Zmień godziny na taki przedział, który mieści się w jednym dniu (czas warszawski, lata 2000–2099). Przy zmianie czasu pomiń godziny, które nie występują lub występują dwukrotnie."],
  simulatedDate: ["Only 19 December 2026 has simulated light and access data. Edit the date to continue.","Symulowane dane o świetle i dostępie dotyczą tylko 19 grudnia 2026 r. Zmień datę, by kontynuować."],
  endAfterStart: ["Choose an end time after the start.","Godzina zakończenia musi być późniejsza niż godzina rozpoczęcia."],
  aerialStart: ["Only the fictional field has an aerial study. Change the start or turn off aerial shots.","Wariant z dronem jest dostępny tylko na fikcyjnym polu. Zmień start lub wyłącz ujęcia z drona."],
  durationSupport: ["Select a 15-second film or the 30-second arch example. Other lengths are unavailable in this demo.","Wybierz film 15-sekundowy lub 30-sekundowy przykład z łukiem. Pozostałe długości nie są tu dostępne."],
  sailLength: ["The red sail study supports a 15-second film only.","Przykład z czerwonym żaglem pozwala tylko na film 15-sekundowy."],
  batteryReset: ["Battery estimates cleared.","Usunięto szacunki dotyczące akumulatora."],
  coastTitle: ["Krynica Morska · Mapped walk","Krynica Morska · trasa piesza z mapy"],
  coastIntro: ["Start at the mapped footway for Wejście 24 on Janusza Korczaka. This is a fixed example start, not a route from an arbitrary pin. The route crosses from paving to sand. A scout must check access, conditions and sightlines.","Zacznij na ścieżce do Wejścia 24 przy ul. Janusza Korczaka. To stały punkt przykładu, a nie trasa od wybranego punktu. Chodnik przechodzi w piasek. Sprawdź dostęp, warunki i widoczność na miejscu."],
  krakowTitle: ["Kraków · Mapped walks","Kraków · trasy piesze z mapy"],
  krakowIntro: ["Start at the west entrance to the Rynek passage. Mapped paths and offline daylight estimates. Access needs a scout report. Viewpoints and film ideas are illustrative.","Zacznij przy zachodnim wejściu do pasażu na Rynku. Ścieżki pochodzą z mapy, a szacunki światła działają offline. Sprawdź dostęp na miejscu. Punkty widokowe i pomysły na film są orientacyjne."],
  unsupportedPrompt: ["Only the displayed sample is available for this wording. Use {place} on {date}, {start}–{end} Europe/Warsaw? Your text stays in the brief. The demo uses the limits shown above.","Ten opis nie pasuje do gotowego przykładu. Użyć punktu „{place}” dnia {date}, w godz. {start}–{end} (Europe/Warsaw)? Twój tekst zostanie w opisie. Przykład użyje limitów z formularza."],
  changes: ["{field} · current {before} → proposed {after}","{field}: obecnie {before}, proponujemy {after}"],
  restriction: ["Site restrictions","Ograniczenia w tym miejscu"],
  restrictionIntro: ["Record a restriction you already know applies at this start. This is a local filter, not an official site check. An empty field does not mean permission.","Zapisz ograniczenie, które już znasz i które dotyczy tego punktu. To lokalny filtr, a nie oficjalna kontrola. Puste pole nie oznacza zgody."],
  flightProhibited: ["Drone flight prohibited","Zakaz lotów dronem"],
  groundRestriction: ["Known ground restriction","Znane ograniczenie na miejscu"],
  noRestriction: ["None recorded / unknown","Brak zapisu lub nieznane"],
  military: ["Military or restricted site","Teren wojskowy lub objęty ograniczeniami"],
  photoBan: ["Photography prohibited","Zakaz fotografowania"],
  accessClosed: ["Public access closed or restricted","Dostęp publiczny zamknięty lub ograniczony"],
  saveRestriction: ["Apply site report","Zapisz ograniczenie"],
  restrictionStorage: ["Only these restrictions are stored in this browser. To remove an earlier report, clear its input and apply again.","Tylko te ograniczenia są przechowywane w tej przeglądarce. Aby usunąć wcześniejszy zapis, wyczyść odpowiednie pole i zapisz ponownie."],
  restrictionScope: ["Local reports are only supported at the built-in starts.","Lokalne zapisy są dostępne tylko dla gotowych punktów startowych."],
  jurisdiction: ["Local laws and requirements apply. You are responsible for checking and complying with them.","Obowiązują miejscowe przepisy i wymagania. To Ty odpowiadasz za ich sprawdzenie i przestrzeganie."],
  reportSaved: ["Site report saved on this device.","Zapisano ograniczenie na tym urządzeniu."],
  reportUnavailable: ["Storage unavailable. Any known restrictions remain in effect for this session.","Pamięć przeglądarki jest niedostępna. Znane ograniczenia nadal obowiązują w tej sesji."],
  reportUnreadable: ["Site reports cannot be read in this browser.","Nie można odczytać ograniczeń zapisanych w tej przeglądarce."],
  worldChoose: ["Choose a worldwide location →","Wybierz miejsce na świecie →"],
  language: ["Brief language","Język formularza"],
  coverage: ["Brief in English; additional Polish coverage is available in World.","Formularz, porównanie, przewodnik terenowy i zapisane plany są dostępne po polsku."],
  fieldDisplay: ["Fictional field, Poland","Fikcyjne pole, Polska"],
  chooseDate: ["Choose date","Wybierz datę"],
  yes: ["Yes","Tak"],
  no: ["No","Nie"],
  fixtureInvalid: ["Unknown demo. Choose an example from Sample data.","Nieznany przykład. Wybierz jeden z menu „Przykłady”."],
  offline: ["Offline · Recheck conditions before reuse","Tryb offline. Przed ponownym użyciem sprawdź warunki."],
} as const;
export type BriefCopy = keyof typeof copy;

export function briefWords(lang: BriefLanguage, key: BriefCopy, values: Record<string,string|number> = {}) {
  return copy[key][lang === 'pl' ? 1 : 0].replace(/\{([a-z]+)\}/g, (original, token: string) =>
    Object.hasOwn(values, token) ? String(values[token]) : original);
}

export function briefDate(date: string, lang: BriefLanguage) {
  const value = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(+value) || value.toISOString().slice(0,10) !== date) {
    return briefWords(lang, 'chooseDate');
  }
  return new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(value);
}

const creativeDefaults = new Map([
  ['Moody', 'Nastrojowy'], ['Melancholic', 'Melancholijny'], ['Quiet', 'Spokojny'], ['Bright','Jasny'],
  ['Kraków before it wakes up', 'Kraków przed przebudzeniem'],
  ['Pines, sand and water', 'Sosny, piasek i woda'], ['Red sail', 'Czerwony żagiel'],
]);

export function defaultBriefText(value: string, lang: BriefLanguage, edited = false) {
  return lang === 'pl' && !edited ? creativeDefaults.get(value) ?? value : value;
}
