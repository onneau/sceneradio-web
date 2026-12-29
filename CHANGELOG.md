# Changelog

Per version a heading `## <version number>` (the same as `version` in `package.json`) with a list, in two languages under
`### English` and `### Nederlands`. The GitHub Action puts the lines under the heading of the new version in the GitHub
Release, and the web app shows them under Settings at "Update available", in the visitor's language.

Per versie een kopje `## <versienummer>` met een opsomming, in twee talen. De GitHub Action zet de regels in de GitHub
Release, en de webapp toont ze onder Instellingen bij "Update beschikbaar", in de taal van de bezoeker.

## 1.5.0
### English
- New: new look for the tuner: a graphite front in a wooden frame, dark glass with green illumination, copper button rims and a cyan pointer and needle. The ring around the push button while connecting is now green. It works the same; the look is fixed and has no setting

### Nederlands
- Nieuw: nieuw uiterlijk voor de tuner: een graphiet frontje in een houten rand, donker glas met groene verlichting, koperen knoprandjes en een cyaan wijzer en naald. De ring om de drukknop tijdens het verbinden is nu groen. De werking is hetzelfde; het uiterlijk is vast en heeft geen instelling

## 1.4.0
### English
- New: Settings > Display > "Playback controls": choose between the standard buttons (previous station, play/pause, next station) and the tuner. The tuner then takes the place of the buttons. The default is the standard buttons
- New: the middle of the tuning knob is a push button with an engraved symbol: tap it to pause or resume. An amber ring lights up around it while connecting. The rim of the knob stays for tuning
- Improved: the "Tuner in the player" switch (1.9.0) is replaced by this choice. Whoever wants to keep the tuner picks it once under Playback controls

### Nederlands
- Nieuw: Instellingen > Weergave > "Afspeelbediening": kies tussen de standaard knoppen (vorige zender, afspelen/pauze, volgende zender) en de tuner. De tuner komt dan in de plaats van de knoppen. De beginstand zijn de standaard knoppen
- Nieuw: in het midden van de draaiknop zit een drukknop met een gegraveerd teken: tik erop om te pauzeren of te hervatten. Tijdens het verbinden brandt er een amber ring omheen. De rand van de knop blijft voor afstemmen
- Verbeterd: de schakelaar "Tuner in de speler" (1.9.0) is vervangen door deze keuze. Wie de tuner wil houden, kiest hem één keer onder Afspeelbediening

## 1.3.0
### English
- New: tuner in the player. Below the copper bars is a tuning dial in a 1970s hi-fi style with a metal knob, a signal meter and a choice between FM and DAB+. Every station gets a fixed frequency on each band, derived from its name (the same as in the Android app). Turn the knob (also with the mouse wheel or the arrow keys), drag or tap the dial: the station starts playing as soon as the pointer rests for a moment. The arrows next to the knob jump to the previous and the next station on the dial. The frequencies are for show only: the stations still play over the internet
- New: Settings > Display > "Tuner in the player" turns the tuner off. The chosen band (FM or DAB+) is remembered per browser
- Improved: the keyboard hints now sit at the top of the screen so they do not end up behind the tuner

### Nederlands
- Nieuw: tuner in de speler. Onder de koperbalken staat een afstemschaal in jaren-70 hifi-stijl met een metalen draaiknop, een signaalmeter en een keuze tussen FM en DAB+. Elke zender krijgt op elke band een vaste frequentie, afgeleid van de naam (dezelfde als in de Android-app). Draai aan de knop (ook met het muiswiel of de pijltjestoetsen), sleep of tik op de schaal: de zender begint te spelen zodra de wijzer even stilstaat. De pijltjes naast de knop springen naar de vorige en de volgende zender op de schaal. De frequenties zijn alleen voor de sier: de zenders spelen gewoon via internet
- Nieuw: Instellingen > Weergave > "Tuner in de speler" zet de tuner uit. De gekozen band (FM of DAB+) wordt per browser onthouden
- Verbeterd: de toetsenbordtips staan nu boven in beeld, zodat ze niet achter de tuner komen te zitten

## 1.2.1
### English
- Fixed: on an iPhone or iPad (in any browser) the equalizer did not move, because Safari does not let a page measure the sound of a live stream. It now moves to its own rhythm there and the stream plays directly. Settings → Equalizer sensitivity says so on those devices
- Improved: Safari on the Mac switches to that same rhythm if it only measures zeros for a few seconds

### Nederlands
- Opgelost: op een iPhone of iPad (in elke browser) bewoog de equalizer niet, omdat Safari een pagina het geluid van een live stream niet laat meten. De equalizer beweegt daar nu op een eigen ritme en de stream speelt rechtstreeks. Onder Instellingen staat bij Gevoeligheid equalizer dat het daar een eigen ritme is
- Verbeterd: Safari op de Mac schakelt over op datzelfde ritme als hij na een paar seconden alleen nullen meet

## 1.2.0
### English
- New: logging in with your own account. If you set `ADMIN_PASSWORD`, logging in is required (the administrator logs in as `admin`) and the administrator creates the accounts for others under Users. Without `ADMIN_PASSWORD` nothing changes
- New: favorites, language, visualizer settings, slogans, volume and last station belong to your account and apply on every device; logging out wipes them from the browser
- New: Users (administrator only): create an account (with a random password that is shown once), reset the password, disable and delete; Settings → My account: change password, log out and log out everywhere
- Note: with an `ADMIN_PASSWORD`, nobody can listen without an account any more. The login screen is in Dutch and English

### Nederlands
- Nieuw: inloggen met een eigen account. Stel je `ADMIN_PASSWORD` in, dan is inloggen verplicht (de beheerder logt in als `admin`) en maakt de beheerder onder Gebruikers de accounts voor anderen aan. Zonder `ADMIN_PASSWORD` verandert er niets
- Nieuw: favorieten, taal, visualizer-instellingen, slogans, volume en laatste zender horen bij je account en gelden op elk apparaat; uitloggen wist ze uit de browser
- Nieuw: Gebruikers (alleen voor de beheerder): account aanmaken (met een willekeurig wachtwoord dat één keer wordt getoond), wachtwoord opnieuw instellen, uitschakelen en verwijderen; Instellingen → Mijn account: wachtwoord wijzigen, uitloggen en overal uitloggen
- Let op: met een `ADMIN_PASSWORD` kan niemand meer luisteren zonder account. Het inlogscherm staat in het Nederlands en Engels

## 1.1.1
### English
- Fixed: the controls now always disappear after 8 seconds without movement, also when the mouse stays over the buttons, a button still has focus or the stream stalls briefly; only when paused or on an error do they stay
- New: the menus (Stations, Settings) go back to the visualizer by themselves after 10 seconds without movement, tap or key press, as long as music is playing and you are not typing; the Esc key does it right away
- Improved: choosing a station first goes to the visualizer and only then starts the music, so going back does not depend on the stream
- New: the slogans in the visualizer are typed, swing opposite to the station name and are erased again, as in the Android app

### Nederlands
- Opgelost: de bediening verdwijnt nu altijd na 8 seconden zonder beweging, ook als de muis boven de knoppen blijft staan, een knop nog de focus heeft of de stream even stokt; alleen bij pauze of een storing blijft ze staan
- Nieuw: de menu's (Zenders, Instellingen) gaan na 10 seconden zonder beweging, tik of toets vanzelf terug naar de visualizer, zolang er muziek speelt en je niet aan het typen bent; de Esc-toets doet het meteen
- Verbeterd: een zender kiezen gaat eerst naar de visualizer en start dan pas de muziek, zodat het terugkeren niet van de stream afhangt
- Nieuw: de slogans in de visualizer worden getypt, zwaaien tegengesteld aan de zendernaam en worden weer gewist, zoals in de Android-app

## 1.1.0
### English
- New: the player is now the whole screen: the visualizer fills the picture and adapts to the shape of your screen (landscape, portrait or widescreen, on a phone, tablet, laptop or TV)
- New: the controls (previous, pause, next, volume) are laid over the picture and disappear after 8 seconds while music is playing; move the mouse or tap the picture to bring them back. Keys: space bar, arrows and F for full screen
- Improved: Stations and Settings are on their own page, via the menu at the top left; "← Player" takes you back. After choosing a station you go straight back to the visualizer
- New: test server for your own computer: `sh testserver.sh` (with sample stations, or with `--live` using the real station list)

### Nederlands
- Nieuw: de speler is nu het hele scherm: de visualizer vult het beeld en past zich aan de verhouding van je scherm aan (liggend, staand of breedbeeld, op een telefoon, tablet, laptop of tv)
- Nieuw: de bediening (vorige, pauze, volgende, volume) ligt over het beeld en verdwijnt na 8 seconden terwijl er muziek speelt; beweeg de muis of tik op het beeld om haar terug te halen. Toetsen: spatiebalk, pijltjes en F voor volledig scherm
- Verbeterd: Zenders en Instellingen staan op een eigen pagina, via het menu linksboven; "← Speler" brengt je terug. Na het kiezen van een zender ga je meteen terug naar de visualizer
- Nieuw: testserver voor je eigen computer: `sh testserver.sh` (met voorbeeldzenders, of met `--live` met de echte zenderlijst)

## 1.0.0
### English
- New: SceneRadio as a web app in one Docker container: listen to the default station list (from the public sceneradio-m3u repository) with the Amiga visualizer, on a computer, tablet or phone
- New: Dutch and English, selectable under Settings (by default the page follows your browser)
- New: the cover of the song that is playing, in the visualizer and in the player (tap for full screen); without a cover a photo of the artist (Wikimedia)
- New: copper color, sparkling stars, equalizer sensitivity, dimming after 30 seconds and your own slogans, as in the Android app
- New: backup and restore of the settings of this browser (favorites, volume, last station, language, visualizer and slogans) in one .json file
- New: notice in Settings when a newer version is available, with the two commands to update
- Note: listen-only. There is no management, no password and no tokens; the server relays the streams and does not store audio

### Nederlands
- Nieuw: SceneRadio als webapp in één Docker-container: luister naar de standaard zenderlijst (uit de publieke repository sceneradio-m3u) met de Amiga-visualizer, op een computer, tablet of telefoon
- Nieuw: Nederlands en English, te kiezen onder Instellingen (standaard volgt de pagina je browser)
- Nieuw: de hoes van het nummer dat speelt, in de visualizer en in de speler (tik voor volledig scherm); zonder hoes een foto van de artiest (Wikimedia)
- Nieuw: koperkleur, fonkelende sterren, gevoeligheid van de equalizer, dimmen na 30 seconden en eigen slogans, zoals in de Android-app
- Nieuw: back-up en terugzetten van de instellingen van deze browser (favorieten, volume, laatste zender, taal, visualizer en slogans) in één .json-bestand
- Nieuw: melding in Instellingen als er een nieuwere versie is, met de twee commando's om bij te werken
- Let op: alleen luisteren. Er is geen beheer, geen wachtwoord en geen token; de server geeft de streams door en slaat geen audio op
