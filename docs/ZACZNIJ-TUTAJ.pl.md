# Drone SmartScout: zacznij tutaj

Masz 45 minut w Krakowie i chcesz nakręcić krótki film w pobliżu Rynku. Sprawdź dwa pomysły, obejrzyj próbki montażu i zabierz w teren listę ujęć. Wystarczy przeglądarka. Nie potrzebujesz drona, konta ani klucza API.

## Uruchom przykład

W katalogu projektu otwórz terminal. Potrzebujesz Node.js w wersji 22.17 lub nowszej oraz npm. Pierwsze pobranie zależności może wymagać internetu.

```sh
npm ci
npm run build
npm run preview
```

Otwórz [polski przykład z Krakowa](http://localhost:4173/?demo=krakow&lang=pl). Jeśli terminal poda inny port, użyj podanego adresu i dopisz `/?demo=krakow&lang=pl`. Do sprawdzenia działania offline użyj trybu `preview`, nie `dev`.

1. Kliknij **Znajdź ujęcia**, zaznacz **A** i **C**, a potem wybierz **Analizuj i porównaj (2)**. Dopiero wtedy powstaną próbki dla wybranych pomysłów.
2. Przy **A** wybierz **Odtwórz próbkę**. To niemy podgląd montażu, nie nagranie terenu. Kliknij **Wybierz ten plan**, aby otworzyć listę ujęć.
3. Kliknij **Zapisz na tym urządzeniu**. Poczekaj na komunikat **Przewodnik i ilustracje są dostępne offline.**
4. Odłącz internet lub włącz tryb offline w narzędziach deweloperskich. Przeładuj ten sam adres, kliknij **Zapisane**, a następnie **Otwórz przewodnik terenowy**. Otwórz próbkę przyciskiem **Zobacz próbkę i ujęcia**. Przewodnik i próbka nadal powinny działać. Przed następną próbą przywróć połączenie.

Plan i notatki pozostają w profilu przeglądarki. Każdy, kto używa tego profilu, może je otworzyć. To nie kopia zapasowa. Użyj **Drukuj przewodnik**, jeśli chcesz zabrać w teren osobną kopię.

## Opisz własne ujęcia z ziemi

W tym samym przykładzie możesz też wybrać **Ustaw preferencje** i wpisać w polu **Twój opis**:

> Kraków; mam 57 minut; do 6 minut pieszo; ujęcia z ziemi; spokojny klimat; z powrotem

Kliknij **Znajdź ujęcia**. Na ekranie **Sprawdź rozpoznane pola** zobaczysz, które ustawienia zostaną zmienione. Wybierz **Zastosuj rozpoznane pola** lub **Zachowaj moje obecne pola**, a potem ponownie kliknij **Znajdź ujęcia**.

To prosty słownik krótkich fraz po polsku i angielsku, nie rozmowa z AI. Obsługuje dwa wbudowane punkty startowe (Kraków i Krynicę Morską), czas, limit dojścia, powrót, ujęcia z ziemi i wybrane określenia nastroju lub światła. Daty, godziny, lokalizacje spoza tych przykładów i dowolny opis nie zmienią pól. Jeśli choć jednej części nie da się rozpoznać, całość pozostanie notatką.

Aby wybrać inne miejsce, otwórz [Atlas świata](worldwide.md). Poza wbudowanymi trasami dla dwóch punktów oddalonych o nie więcej niż 15 km Atlas może podać przybliżony dystans i czas, nie wskazówki dojścia. Własny ślad GPX można odczytać lokalnie; nie jest wysyłany ani zapisywany. Żaden z przykładów nie potwierdza pogody, dostępu, prawa do fotografowania ani zgody na lot.

Coś nie działa? [Zgłoś błąd](https://github.com/PangolinServices/Drone-SmartScout/issues/new). Podaj wersję, przeglądarkę oraz krok, na którym wystąpił problem. Nie dołączaj prywatnych punktów, notatek ani plików GPX.
