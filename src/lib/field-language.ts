import { compareText, type BriefLanguage } from './compare-language';

// Read-only presentation. Guide snapshots are never modified to match a locale.
const fieldCopy: Readonly<Record<string, string>> = {
  "Field guide": "Przewodnik terenowy",
  "Saved snapshot": "Zapisany plan",
  "Recheck before reuse.": "Sprawdź ponownie przed użyciem.",
  "Shot progress": "Postęp ujęć",
  "Rehearsal clock": "Zegar próby",
  "Outing clock (manual)": "Zegar wyjścia (ręczny)",
  "Demo clock": "Zegar przykładu",
  "Start rehearsal": "Rozpocznij próbę",
  "Start outing": "Rozpocznij wyjście",
  "Finished early": "Zakończono wcześniej",
  "Shot list complete": "Lista ujęć ukończona",
  "Stay flexible at the light transition.": "Uwzględnij zmianę warunków świetlnych.",
  "Back": "Wstecz",
  "Return to current shot": "Wróć do bieżącego ujęcia",
  "Next shot": "Następne ujęcie",
  "Skip stop": "Pomiń punkt",
  "Finish early": "Zakończ wcześniej",
  "Finish early.": "Zakończ wcześniej.",
  "Prioritise return.": "W pierwszej kolejności wróć.",
  "Keep the remaining buffer.": "Zachowaj pozostały zapas.",
  "the last stop": "ostatni punkt",
  "Saving keeps the brief, notes and progress in this browser. Anyone using this profile can reopen them, even offline.": "Zapis przechowuje opis, notatki i postęp w tej przeglądarce. Każdy, kto korzysta z tego profilu, może je otworzyć, także bez połączenia.",
  "Save on this device": "Zapisz na tym urządzeniu",
  "Saved on this device": "Zapisano na tym urządzeniu",
  "Saving…": "Zapisywanie…",
  "Save as a study": "Zapisz jako wariant",
  "Print guide": "Drukuj przewodnik",
  "Save status": "Stan zapisu",
  "Offline guide and illustrations cached.": "Przewodnik i ilustracje są dostępne offline.",
  "Offline cache unconfirmed.": "Nie potwierdzono dostępności bez połączenia.",
  "Browser storage may be cleared. Keep a print copy.": "Pamięć przeglądarki może zostać wyczyszczona. Zachowaj wydruk.",
  "Hide sample": "Ukryj próbkę",
  "Review sample and shots": "Zobacz próbkę i ujęcia",
  "Back to Explore": "Wróć do formularza",
  "Saved plans": "Zapisane plany",
  "Saved library title": "Zapisane na tym urządzeniu",
  "These are local snapshots. Browser storage can be cleared. Print a copy for the field.": "Przechowywanie w tej przeglądarce jest lokalne. Jej pamięć może zostać wyczyszczona. Zabierz wydruk w teren.",
  "No saved plans yet.": "Nie ma jeszcze zapisanych planów.",
  "Open field guide": "Otwórz przewodnik terenowy",
  "Open study": "Otwórz wariant",
  "Confirm delete": "Potwierdź usunięcie",
  "Delete": "Usuń",
  "Saved": "Zapisano",
  "Plan deleted.": "Usunięto plan.",
  "Could not delete the saved plan.": "Nie udało się usunąć zapisanego planu.",
  "Could not save on this device. Print a copy.": "Nie udało się zapisać na tym urządzeniu. Zachowaj wydruk.",
  "Save failed. Print a copy for offline use.": "Nie udało się zapisać. Jeśli nie będzie połączenia, skorzystaj z wydruku.",
  "Local storage unavailable. Print your guide before leaving.": "Pamięć przeglądarki jest niedostępna. Wydrukuj przewodnik przed wyjściem.",
  "Practice and offline storage": "Próby i zapis offline",
  "A saved guide is a local snapshot, not an access, weather or airspace update. Recheck conditions and local restrictions before use.": "Zapisany przewodnik to migawka planu, a nie aktualizacja dostępu, pogody lub przestrzeni powietrznej. Przed użyciem sprawdź warunki i ograniczenia na miejscu.",
  "Saved timestamp uses the device clock.": "Data zapisu jest podana w czasie urządzenia.",
};

export function fieldText(lang: BriefLanguage, source: string) {
  return lang === 'pl' && Object.hasOwn(fieldCopy,source) ? fieldCopy[source] : compareText(lang,source);
}

export function savedStamp(value: string, lang: BriefLanguage) {
  const instant = new Date(value);
  if(lang==='en') return instant.toLocaleString();
  if(!Number.isFinite(+instant))return 'Nieznana data zapisu';
  // This is the timestamp of the local save, not the outing's Warsaw civil clock.
  return new Intl.DateTimeFormat('pl-PL',{dateStyle:'medium',timeStyle:'short'}).format(instant);
}
