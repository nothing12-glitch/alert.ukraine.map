export type Language = 'uk' | 'en' | 'pl'

export const languageOptions: { code: Language; label: string; name: string }[] = [
  { code: 'uk', label: 'UA', name: 'Українська' },
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'pl', label: 'PL', name: 'Polski' },
]

const locales: Record<Language, string> = { uk: 'uk-UA', en: 'en-GB', pl: 'pl-PL' }

const messages = {
  'app.title': {
    uk: 'Повітряна мапа України',
    en: 'Air alert map of Ukraine',
    pl: 'Mapa alarmów powietrznych Ukrainy',
  },
  'brand.aria': {
    uk: 'Повітряна мапа України',
    en: 'Air alert map of Ukraine',
    pl: 'Mapa alarmów powietrznych Ukrainy',
  },
  'brand.title': {
    uk: 'ПОВІТРЯНА МАПА',
    en: 'AIR ALERT MAP',
    pl: 'MAPA ALARMÓW POWIETRZNYCH',
  },
  'brand.subtitle': {
    uk: 'УКРАЇНА · LIVE',
    en: 'UKRAINE · LIVE',
    pl: 'UKRAINA · LIVE',
  },
  'lang.aria': {
    uk: 'Мова інтерфейсу',
    en: 'Interface language',
    pl: 'Język interfejsu',
  },

  'conn.polling': { uk: 'ДАНІ ОНОВЛЮЮТЬСЯ', en: 'DATA REFRESHING', pl: 'DANE ODŚWIEŻANE' },
  'conn.stale': { uk: 'ДАНІ ЗАСТАРІЛІ', en: 'DATA OUTDATED', pl: 'DANE NIEAKTUALNE' },
  'conn.offline': { uk: 'НЕМАЄ ЗВ’ЯЗКУ', en: 'NO CONNECTION', pl: 'BRAK POŁĄCZENIA' },
  'conn.connecting': { uk: 'З’ЄДНАННЯ', en: 'CONNECTING', pl: 'ŁĄCZENIE' },

  'banner.red': { uk: 'ЧЕРВОНИЙ РІВЕНЬ ЗАГРОЗИ', en: 'RED THREAT LEVEL', pl: 'CZERWONY POZIOM ZAGROŻENIA' },
  'banner.yellow': { uk: 'ЖОВТИЙ РІВЕНЬ ЗАГРОЗИ', en: 'YELLOW THREAT LEVEL', pl: 'ŻÓŁTY POZIOM ZAGROŻENIA' },
  'banner.country': { uk: 'СТАН ПО ВСІЙ КРАЇНІ', en: 'COUNTRY-WIDE STATUS', pl: 'SYTUACJA W CAŁYM KRAJU' },
  'banner.waiting': { uk: 'очікування даних', en: 'waiting for data', pl: 'oczekiwanie na dane' },
  'sync.received': {
    uk: 'ОТРИМАНО {time} · {age} тому',
    en: 'RECEIVED {time} · {age} ago',
    pl: 'OTRZYMANO {time} · {age} temu',
  },
  'sync.next': { uk: 'через {seconds} с', en: 'in {seconds}s', pl: 'za {seconds}s' },
  'sync.nextHint': {
    uk: 'Наступна перевірка знімка. Саме джерело встигає оновити дані не частіше ніж раз на хвилину.',
    en: 'Next snapshot check. The source itself can update no more than once a minute.',
    pl: 'Następne sprawdzenie migawki. Samo źródło aktualizuje się nie częściej niż raz na minutę.',
  },
  'sync.receivedShort': {
    uk: 'ОТРИМАНО {time}',
    en: 'RECEIVED {time}',
    pl: 'OTRZYMANO {time}',
  },
  'sync.live': { uk: 'наживо', en: 'live', pl: 'na żywo' },
  'sync.liveHint': {
    uk: 'Мапа стежить за джерелом у реальному часі й малює зміну одразу, як тільки знімок з’явиться.',
    en: 'The map watches the source in real time and draws each change the moment the snapshot appears.',
    pl: 'Mapa śledzi źródło w czasie rzeczywistym i pokazuje zmianę w chwili pojawienia się migawki.',
  },
  'banner.refresh': { uk: 'Оновити дані', en: 'Refresh data', pl: 'Odśwież dane' },

  'headline.syncing': {
    uk: 'Синхронізуємо поточний стан',
    en: 'Syncing the current status',
    pl: 'Synchronizacja bieżącego stanu',
  },
  'headline.noConnection': {
    uk: 'Немає зв’язку з джерелом',
    en: 'No connection to the source',
    pl: 'Brak połączenia ze źródłem',
  },
  'headline.fetchFailed': {
    uk: 'Не вдалося отримати дані',
    en: 'Failed to fetch data',
    pl: 'Nie udało się pobrać danych',
  },
  'headline.red': {
    uk: 'Червоний рівень загрози у {count} {regions}',
    en: 'Red threat level in {count} {regions}',
    pl: 'Czerwony poziom zagrożenia w {count} {regions}',
  },
  'headline.yellow': {
    uk: 'Жовтий рівень загрози у {count} {regions}',
    en: 'Yellow threat level in {count} {regions}',
    pl: 'Żółty poziom zagrożenia w {count} {regions}',
  },
  'headline.partial': {
    uk: 'Тривога частково у {count} {regions}',
    en: 'Partial alerts in {count} {regions}',
    pl: 'Częściowe alarmy w {count} {regions}',
  },
  'banner.partial': {
    uk: 'Частково: {regions} · {districts}',
    en: 'Partial: {regions} · {districts}',
    pl: 'Częściowo: {regions} · {districts}',
  },
  'banner.partialHint': {
    uk: 'Тривога оголошена лише в окремих районах цих областей',
    en: 'The alert covers only some districts of these regions',
    pl: 'Alarm obejmuje tylko niektóre rejony tych obwodów',
  },
  'headline.none': {
    uk: 'Активних загроз не зафіксовано',
    en: 'No active threats recorded',
    pl: 'Nie odnotowano aktywnych zagrożeń',
  },

  'mode.aria': { uk: 'Режим оновлення карти', en: 'Map update mode', pl: 'Tryb aktualizacji mapy' },
  'mode.eyebrow': { uk: 'РЕЖИМ ОНОВЛЕННЯ', en: 'UPDATE MODE', pl: 'TRYB AKTUALIZACJI' },
  'mode.polling': {
    uk: 'Наша мапа: знімок джерела щохвилини',
    en: 'Our map: source snapshot every minute',
    pl: 'Nasza mapa: migawka źródła co minutę',
  },
  'mode.snapshot': {
    uk: 'Наша мапа: хвилинні знімки офіційного джерела',
    en: 'Our map: one-minute snapshots from the official source',
    pl: 'Nasza mapa: minutowe migawki oficjalnego źródła',
  },
  'mode.poll': { uk: 'Автооновлення', en: 'Auto-update', pl: 'Automatycznie' },
  'mode.live': { uk: 'Наживо', en: 'Live', pl: 'Na żywo' },
  'mode.pollingHint': {
    uk: 'Перевіряти знімок кожні 20 секунд: джерело видає не більше одного оновлення на хвилину',
    en: 'Check the snapshot every 20 seconds: the source publishes at most one update a minute',
    pl: 'Sprawdzaj migawkę co 20 sekund: źródło publikuje najwyżej jedną aktualizację na minutę',
  },
  'mode.liveHint': {
    uk: 'Перевіряти знімок кожні 5 секунд, щоб мапа реагувала в перші ж секунди після публікації',
    en: 'Check the snapshot every 5 seconds so the map reacts within seconds of a publication',
    pl: 'Sprawdzaj migawkę co 5 sekund, aby mapa reagowała w ciągu sekund po publikacji',
  },
  'ticker.eyebrow': { uk: 'СТРІЧКА ЗМІН', en: 'CHANGE TICKER', pl: 'TAŚMIA ZMIAN' },
  'ticker.hint': {
    uk: 'Останні зміни на мапі. Натисніть рядок, щоб наблизити область.',
    en: 'Latest changes on the map. Select a row to zoom to that region.',
    pl: 'Ostatnie zmiany na mapie. Kliknij wiersz, aby przybliżyć obwód.',
  },
  'legend.pulse': { uk: 'Щойно змінилось', en: 'Just changed', pl: 'Właśnie się zmieniło' },
  'spark.label': { uk: 'ГОДИНА', en: 'HOUR', pl: 'GODZINA' },
  'replay.label': { uk: 'Повтор доби', en: 'Day replay', pl: 'Powtórka dnia' },
  'replay.hint': { uk: 'Перегляньте, як тривоги рухались протягом доби; крок — 5 хвилин', en: 'Review how alerts moved through the day; step is 5 minutes', pl: 'Zobacz, jak alarmy przesuwały się w ciągu dnia; krok to 5 minut' },
  'replay.live': { uk: 'наживо', en: 'live', pl: 'na żywo' },
  'replay.now': { uk: 'До живих даних', en: 'Back to live', pl: 'Wróć do danych na żywo' },
  'week.title': { uk: 'Тиждень тривог', en: 'Alert week', pl: 'Tydzień alarmów' },
  'week.hint': { uk: 'Скільки п’ятихвилинних періодів области були під тривогою за останні 7 днів (UTC)', en: 'Five-minute periods a region spent under alert over the last 7 days (UTC)', pl: 'Pięciominutowe okresy alarmów w regionie z ostatnich 7 dni (UTC)' },
  'week.aria': { uk: 'Графік тривог за останні сім днів', en: 'Alert chart for the last seven days', pl: 'Wykres alarmów z ostatnich siedmiu dni' },
  'week.table': { uk: 'Таблиця тижня', en: 'Week table', pl: 'Tabela tygodnia' },
  'week.colDay': { uk: 'День', en: 'Day', pl: 'Dzień' },
  'week.colMinutes': { uk: 'Хвилини', en: 'Minutes', pl: 'Minuty' },
  'week.colShare': { uk: 'Частка', en: 'Share', pl: 'Udział' },
  'week.colRed': { uk: 'Червоний', en: 'Red', pl: 'Czerwony' },
  'week.worst': { uk: 'Найгірший день тижня — {day}', en: 'The worst day of the week is {day}', pl: 'Najgorszy dzień tygodnia to {day}' },
  'week.fortnight': { uk: 'Тренд за два тижні', en: 'Two-week trend', pl: 'Trend dwutygodniowy' },
  'week.fortnightAria': { uk: 'Мінімал трену за два тижні, пік {peak} хвилин', en: 'Two-week trend sparkline, peak {peak} minutes', pl: 'Sparkline trendu dwutygodniowego, szczyt {peak} minut' },
  'day.topRaions': { uk: 'Райони-лідери зараз', en: 'Top raions right now', pl: 'Rejony liderzy teraz' },
  'trend.up': { uk: 'На {n} більше тривог, ніж пів години тому', en: '{n} more alerts than half an hour ago', pl: 'O {n} więcej alarmów niż pół godziny temu' },
  'trend.down': { uk: 'На {n} менше тривог, ніж пів години тому', en: '{n} fewer alerts than half an hour ago', pl: 'O {n} mniej alarmów niż pół godziny temu' },
  'trend.flat': { uk: 'Кількість тривог не змінилася за пів години', en: 'Alert count unchanged over the last half hour', pl: 'Liczba alarmów bez zmian w ostatniej połowie godziny' },
  'day.topRaionsHint': { uk: 'Райони з найбільшою кількістю активних тривог', en: 'Raions with the most active alerts', pl: 'Rejony z największą liczbą aktywnych alarmów' },
  'radar.title': { uk: 'Профіль загроз', en: 'Threat profile', pl: 'Profil zagrożeń' },
  'radar.hint': { uk: 'Активні тривоги просто зараз за видами', en: 'Currently active alerts by threat kind', pl: 'Aktywne alarmy teraz według rodzaju' },
  'radar.aria': { uk: 'Радар загроз: {kinds}', en: 'Threat radar: {kinds}', pl: 'Radar zagrożeń: {kinds}' },
  'shortcuts.button': { uk: 'Клавіші', en: 'Keys', pl: 'Klawisze' },
  'shortcuts.hint': { uk: 'Показати клавіатурні скорочення', en: 'Show keyboard shortcuts', pl: 'Pokaż skróty klawiaturowe' },
  'shortcuts.title': { uk: 'Клавіатурні скорочення', en: 'Keyboard shortcuts', pl: 'Skróty klawiaturowe' },
  'shortcuts.close': { uk: 'Закрити довідку', en: 'Close help', pl: 'Zamknij pomoc' },
  'shortcuts.help': { uk: 'відкриває та закриває цю довідку', en: 'opens and closes this help', pl: 'otwiera i zamyka tę pomoc' },
  'shortcuts.search': { uk: 'переходить до пошуку по областях', en: 'jumps to the region search', pl: 'przechodzi do wyszukiwania regionów' },
  'shortcuts.fullscreen': { uk: 'розгортує мапу на весь екран', en: 'toggles fullscreen map', pl: 'przełącza mapę pełnoekranową' },
  'shortcuts.settings': { uk: 'відкриває та закриває налаштування', en: 'opens and closes settings', pl: 'otwiera i zamyka ustawienia' },
  'shortcuts.typeahead': { uk: 'набір літер переходить до області за назвою', en: 'typing letters jumps to a region by name', pl: 'wpisywanie liter przechodzi do regionu po nazwie' },
  'settings.button': { uk: 'Налаштування', en: 'Settings', pl: 'Ustawienia' },
  'settings.title': { uk: 'Налаштування інтерфейсу', en: 'Interface settings', pl: 'Ustawienia interfejsu' },
  'settings.close': { uk: 'Закрити налаштування', en: 'Close settings', pl: 'Zamknij ustawienia' },
  'settings.theme': { uk: 'Тема', en: 'Theme', pl: 'Motyw' },
  'settings.themeAuto': { uk: 'Авто', en: 'Auto', pl: 'Auto' },
  'settings.themeLight': { uk: 'Світла', en: 'Light', pl: 'Jasny' },
  'settings.themeDark': { uk: 'Темна', en: 'Dark', pl: 'Ciemny' },
  'settings.map': { uk: 'Мапа', en: 'Map', pl: 'Mapa' },
  'settings.mapFill': { uk: 'Заливка', en: 'Fill', pl: 'Wypełnienie' },
  'settings.mapHeat': { uk: 'Жар-мапа', en: 'Heat map', pl: 'Mapa ciepła' },
  'settings.mapDots': { uk: 'Крапки', en: 'Dots', pl: 'Kropki' },
  'settings.paletteCb': { uk: 'Для дальтоніків', en: 'Color-blind palette', pl: 'Paleta dla daltonistów' },
  'settings.compact': { uk: 'Компактно', en: 'Compact', pl: 'Kompaktowo' },
  'settings.contrastHigh': { uk: 'Контраст', en: 'Contrast', pl: 'Kontrast' },
  'settings.views': { uk: 'Збережені вигляди', en: 'Saved views', pl: 'Zapisane widoki' },
  'settings.viewName': { uk: 'Назва вигляду', en: 'View name', pl: 'Nazwa widoku' },
  'settings.viewSave': { uk: 'Зберегти', en: 'Save', pl: 'Zapisz' },
  'settings.viewApply': { uk: 'Застосувати вигляд «{name}»', en: 'Apply view “{name}”', pl: 'Zastosuj widok „{name}”' },
  'settings.viewRemove': { uk: 'Видалити вигляд «{name}»', en: 'Delete view “{name}”', pl: 'Usuń widok „{name}”' },
  'settings.updates': { uk: 'Оновлення', en: 'Updates', pl: 'Aktualizacje' },
  'settings.time': { uk: 'Час', en: 'Time', pl: 'Czas' },
  'settings.timeUtc': { uk: 'UTC', en: 'UTC', pl: 'UTC' },
  'settings.timeLocal': { uk: 'Місцевий', en: 'Local', pl: 'Lokalny' },
  'time.local': { uk: 'місцевий', en: 'local', pl: 'lokalny' },
  'settings.notifications': { uk: 'Сповіщення', en: 'Notifications', pl: 'Powiadomienia' },
  'settings.themeHint': { uk: 'Світле чи темне оформлення сайту', en: 'Light or dark look of the site', pl: 'Jasny lub ciemny wygląd strony' },
  'settings.mapHint': { uk: 'Як малюємо тривоги на мапі', en: 'How alerts are drawn on the map', pl: 'Jak alarmy są rysowane na mapie' },
  'settings.updatesHint': { uk: 'Періодичність оновлення даних', en: 'How often the data refreshes', pl: 'Jak często odświeżać dane' },
  'settings.timeHint': { uk: 'Який часовий пояс показувати', en: 'Which time zone to display', pl: 'Którą strefę czasową pokazywać' },
  'settings.notificationsHint': { uk: 'Звуки та ті, кого сповіщати', en: 'Sounds and who gets notified', pl: 'Dźwięki i odbiorcy powiadomień' },
  'settings.viewsHint': { uk: 'Збережи набір фільтрів одним кліком', en: 'Save a set of filters in one click', pl: 'Zapisz zestaw filtrów jednym kliknięciem' },
  'settings.toneClassic': { uk: 'Класичний', en: 'Classic', pl: 'Klasyczny' },
  'settings.quietFrom': { uk: 'Тихо з', en: 'Quiet from', pl: 'Cisza od' },
  'settings.quietTo': { uk: 'до', en: 'until', pl: 'do' },
  'settings.toneRising': { uk: 'Висхідний', en: 'Rising', pl: 'Rosnący' },
  'settings.toneUrgent': { uk: 'Тривожний', en: 'Urgent', pl: 'Pilny' },
  'shortcuts.escape': { uk: 'закриває довідку, тост, повноекранну мапу або вибір', en: 'closes help, toast, fullscreen map or selection', pl: 'zamyka pomoc, toast, pełny ekran lub wybór' },
  'shortcuts.rows': { uk: 'переміщують фокус по списку регіонів', en: 'move focus through the region list', pl: 'przenoszą fokus po liście regionów' },
  'panel.print': { uk: 'Друк', en: 'Print', pl: 'Drukuj' },
  'panel.printHint': { uk: 'Розгорнути всі секції та надрукувати звіт', en: 'Expand all sections and print the report', pl: 'Rozwiń sekcje i wydrukuj raport' },
  'a11y.skip': { uk: 'Перейти до мапи та списку регіонів', en: 'Skip to the map and region list', pl: 'Przejdź do mapy i listy regionów' },
  'a11y.summary': {
    uk: 'Тривогу оголошено в {active} областях: червоних {red}, жовтих {yellow}',
    en: 'Alerts active in {active} regions: {red} red, {yellow} yellow',
    pl: 'Alarmy w {active} regionach: {red} czerwonych, {yellow} żółtych',
  },
  'a11y.loading': { uk: 'Дані про тривоги завантажуються', en: 'Loading alert data', pl: 'Ładowanie danych o alarmach' },
  'print.title': { uk: 'Звіт про тривоги в Україні', en: 'Ukraine alert report', pl: 'Raport alarmów w Ukrainie' },
  'print.generated': { uk: 'Станом на {time} UTC', en: 'As of {time} UTC', pl: 'Stan na {time} UTC' },
  'print.stats': {
    uk: 'Областей із тривогою: {active} (червоних {red}, жовтих {yellow}); часткових зон: {partial}',
    en: 'Regions with alerts: {active} (red {red}, yellow {yellow}); partial zones: {partial}',
    pl: 'Regiony z alarmami: {active} (czerwone {red}, żółte {yellow}); strefy częściowe: {partial}',
  },
  'print.score': { uk: 'індекс небезпеки {score}', en: 'danger index {score}', pl: 'wskaźnik zagrożenia {score}' },
  'print.none': { uk: 'Наразі жодна область не позначена як небезпечна.', en: 'No region is currently marked as dangerous.', pl: 'Żaden region nie jest obecnie oznaczony jako niebezpieczny.' },
  'print.tableTitle': { uk: 'Звід по всіх областях', en: 'Report for all oblasts', pl: 'Raport dla wszystkich obwodów' },
  'print.colRegion': { uk: 'Область', en: 'Oblast', pl: 'Obwód' },
  'print.colState': { uk: 'Стан', en: 'State', pl: 'Stan' },
  'print.colDanger': { uk: 'Індекс', en: 'Index', pl: 'Indeks' },
  'print.colToday': { uk: 'Сьогодні', en: 'Today', pl: 'Dziś' },
  'print.colRaions': { uk: 'Районів', en: 'Raions', pl: 'Rejony' },
  'spark.aria': {
    uk: 'Активні області за останню годину',
    en: 'Active regions over the last hour',
    pl: 'Aktywne obwody w ciągu ostatniej godziny',
  },
  'spark.hint': {
    uk: 'Області з тривогою щохвилини за останню годину; червоним — червоний рівень загрози',
    en: 'Oblasts with an alert each minute over the last hour; red bars are red-level threats',
    pl: 'Obwody z alarmem w każdej minucie ostatniej godziny; czerwone słupki to czerwony poziom',
  },
  'stale.withData': {
    uk: 'Показано останні отримані дані станом на {time}.',
    en: 'Showing the last received data as of {time}.',
    pl: 'Pokazano ostatnie otrzymane dane na {time}.',
  },
  'stale.frozen': {
    uk: 'Джерело не оновлюється: останній знімок станом на {time}.',
    en: 'The source is not updating: the last snapshot is from {time}.',
    pl: 'Źródło się nie aktualizuje: ostatnia migawka jest z {time}.',
  },
  'stale.polling': {
    uk: 'Перевірте з’єднання та спробуйте оновити дані.',
    en: 'Check your connection and try refreshing the data.',
    pl: 'Sprawdź połączenie i spróbuj odświeżyć dane.',
  },
  'stale.retry': { uk: 'Повторити', en: 'Retry', pl: 'Spróbuj ponownie' },
  'stale.down': {
    uk: 'ДЖЕРЕЛО МОВЧИТЬ',
    en: 'SOURCE IS SILENT',
    pl: 'ŹRÓDŁO MILCZY',
  },
  'stale.age': {
    uk: 'Вік даних — {age}.',
    en: 'Data is {age} old.',
    pl: 'Dane mają {age}.',
  },
  'stale.cached': {
    uk: 'Це останній вдалий знімок із пам’яті браузера: мережа не віддала жодного файла.',
    en: 'This is the last working snapshot kept in your browser: the network returned no file.',
    pl: 'To ostatnia udana migawka z pamięci przeglądarki: sieć nie zwróciła żadnego pliku.',
  },
  'stale.otherDay': {
    uk: 'Знімок не з цієї доби (UTC).',
    en: 'The snapshot is not from this UTC day.',
    pl: 'Migawka nie jest z tego dnia UTC.',
  },
  'stale.report': { uk: 'Повідомити про збій', en: 'Report an outage', pl: 'Zgłoś awarię' },

  'pwa.install': { uk: 'Встановити', en: 'Install', pl: 'Zainstaluj' },
  'pwa.installHint': {
    uk: 'Додати мапу на початковий екран. Встановлена мапа відкривається навіть без інтернету — на останньому знімку.',
    en: 'Add the map to your home screen. The installed map opens without internet too, on the last snapshot.',
    pl: 'Dodaj mapę do ekranu głównego. Zainstalowana mapa otwiera się także bez internetu — na ostatniej migawce.',
  },
  'pwa.offline': {
    uk: 'БЕЗ ІНТЕРНЕТУ · ОСТАННІЙ ЗНОМОК',
    en: 'OFFLINE · LAST SNAPSHOT',
    pl: 'BEZ INTERNETU · OSTATNIA MIGAWKA',
  },
  'channel.eyebrow': { uk: 'Діагностика каналу', en: 'Channel diagnostics', pl: 'Diagnostyka kanału' },
  'channel.hint': {
    uk: 'Спроби читання за останню годину: позначка отриманого знімка та хвилини, яких не вдалося дістати.',
    en: 'Read attempts over the last hour: the snapshot that arrived and the minutes that could not be fetched.',
    pl: 'Próby odczytu z ostatniej godziny: otrzymana migawka i minuty, których nie udało się pobrać.',
  },
  'channel.summary': { uk: '{ok} з {total} успішних', en: '{ok} of {total} succeeded', pl: '{ok} z {total} udanych' },
  'channel.clean': { uk: 'без пропусків', en: 'no misses', pl: 'bez przerw' },
  'channel.missed': { uk: 'не віддали: {list}', en: 'missing: {list}', pl: 'brak: {list}' },
  'channel.missTotal': {
    uk: '{count} пропущених спроб',
    en: '{count} missed attempts',
    pl: '{count} pominiętych prób',
  },
  'channel.fromCache': { uk: 'кеш', en: 'cache', pl: 'pamięć' },
  'channel.failed': { uk: 'невдача', en: 'failed', pl: 'błąd' },
  'channel.empty': {
    uk: 'За останню годину спроб читання не було.',
    en: 'No read attempts in the last hour.',
    pl: 'W ostatniej godzinie nie było prób odczytu.',
  },

  'day.eyebrow': { uk: 'ІСТОРІЯ ЗА ДОБУ', en: '24-HOUR HISTORY', pl: 'HISTORIA 24 GODZIN' },
  'day.hint': {
    uk: 'Мапа запам’ятовує кожен п’ятихвилинний період, доки вкладка відкрита. Порожній стовпчик — спокій, сірий — даних не було.',
    en: 'The map remembers every five-minute period while the tab is open. An empty bar is calm, a grey one had no data.',
    pl: 'Mapa zapamiętuje każdy pięciominutowy okres, gdy karta jest otwarta. Pusty słupek to spokój, szary to brak danych.',
  },
  'day.coverage': { uk: '{buckets} періодів по 5 хв · покрито {percent}% доби', en: '{buckets} five-minute periods · {percent}% of the day covered', pl: '{buckets} okresów po 5 min · {percent}% doby' },
  'day.axisStart': { uk: '−24 год', en: '−24 h', pl: '−24 godz' },
  'day.axisMid': { uk: '−12 год', en: '−12 h', pl: '−12 godz' },
  'day.axisEnd': { uk: 'зараз', en: 'now', pl: 'teraz' },
  'day.observed': { uk: 'ПЕРІОДІВ ІЗ ДАНИМИ', en: 'PERIODS WITH DATA', pl: 'OKRESÓW Z DANYMI' },
  'day.observedHint': {
    uk: 'Скільки п’ятихвилинних періодів за добу мапа мала дані',
    en: 'How many five-minute periods today the map actually had data for',
    pl: 'Ile pięciominutowych okresów mapa miała dziś dane',
  },
  'day.quiet': { uk: 'БЕЗ ТРИВОГ', en: 'WITHOUT ALERTS', pl: 'BEZ ALARMÓW' },
  'day.quietHint': {
    uk: 'Періоди, коли жодна область не була під тривогою',
    en: 'Periods when no region was under an alert',
    pl: 'Okresy, w których żaden region nie miał alarmu',
  },
  'day.gaps': { uk: 'БЕЗ ДАНИХ', en: 'NO DATA', pl: 'BEZ DANYCH' },
  'day.gapsHint': {
    uk: 'Періоди, коли даних не було: вкладка закрита або канал мовчав',
    en: 'Periods without any data: tab closed or the feed was silent',
    pl: 'Okresy bez danych: karta zamknięta albo kanał milczał',
  },
  'day.redUnit': { uk: 'ЧЕРВОНИХ ХВИЛИН', en: 'RED MINUTES', pl: 'CZERWONYCH MINUT' },
  'day.redUnitHint': {
    uk: 'Сума хвилин червоного рівня по всіх областях (область × час)',
    en: 'Total red-level minutes summed across all regions (region × time)',
    pl: 'Suma czerwonych minut we wszystkich regionach (region × czas)',
  },
  'day.ranking': { uk: 'НАЙДОВШЕ ПІД ЗАГРОЗОЮ', en: 'LONGEST UNDER THREAT', pl: 'NAJDŁUŻEJ POD ZAGROŻENIEM' },
  'day.csv': { uk: 'CSV історії', en: 'History CSV', pl: 'CSV historii' },
  'day.json': { uk: 'JSON знімок', en: 'JSON snapshot', pl: 'Zrzut JSON' },
  'day.jsonHint': {
    uk: 'Зберегти поточні тривоги та індекси небезпеки у файл JSON',
    en: 'Save current alerts and danger indexes as a JSON file',
    pl: 'Zapisz bieżące alarmy i wskaźniki zagrożenia jako plik JSON',
  },
  'day.csvLive': { uk: 'CSV тривог', en: 'Alerts CSV', pl: 'CSV alarmów' },
  'day.csvLiveHint': {
    uk: 'Зберегти список активних тривог у файл CSV',
    en: 'Save the active alert list as a CSV file',
    pl: 'Zapisz listę aktywnych alarmów jako plik CSV',
  },
  'day.csvTime': { uk: 'Час початку (ISO)', en: 'Started at (ISO)', pl: 'Czas początku (ISO)' },
  'day.csvLevel': { uk: 'Рівень', en: 'Level', pl: 'Poziom' },
  'day.csvScope': { uk: 'Масштаб', en: 'Scope', pl: 'Zakres' },
  'day.csvLocation': { uk: 'Локація', en: 'Location', pl: 'Lokalizacja' },
  'day.csvRegion': { uk: 'Область', en: 'Region', pl: 'Region' },
  'day.csvType': { uk: 'Тип', en: 'Type', pl: 'Typ' },
  'day.empty': {
    uk: 'Історії ще немає: мапа має пропрацювати відкритою хоча б один п’ятихвилинний період.',
    en: 'No history yet: the map has to stay open for at least one five-minute period.',
    pl: 'Historii jeszcze brak: mapa musi być otwarta choć przez jeden pięciominutowy okres.',
  },
  'day.aria': {
    uk: 'Графік кількості областей із тривогою за останню добу',
    en: 'Chart of oblasts with an alert over the last day',
    pl: 'Wykres obwodów z alarmem w ciągu ostatniej doby',
  },
  'day.csvStart': { uk: 'Початок періоду (UTC)', en: 'Period start (UTC)', pl: 'Początek okresu (UTC)' },
  'day.csvActive': { uk: 'Областей із тривогою', en: 'Oblasts with alert', pl: 'Obwodów z alarmem' },
  'day.csvRed': { uk: 'Червоного рівня', en: 'At red level', pl: 'Czerwonego poziomu' },
  'digest.title': { uk: 'ПІДСУМОК ДОБИ', en: 'DAY SUMMARY', pl: 'PODSUMOWANIE DNIA' },
  'digest.today': { uk: 'сьогодні', en: 'today', pl: 'dziś' },
  'digest.yesterday': { uk: 'учора', en: 'yesterday', pl: 'wczoraj' },
  'digest.up': { uk: 'на {n}% більше, ніж учора', en: '{n}% more than yesterday', pl: '{n}% więcej niż wczoraj' },
  'digest.down': { uk: 'на {n}% менше, ніж учора', en: '{n}% less than yesterday', pl: '{n}% mniej niż wczoraj' },
  'digest.flat': { uk: 'як учора', en: 'same as yesterday', pl: 'jak wczoraj' },
  'digest.noBase': { uk: 'учорашніх даних ще немає', en: 'no yesterday data yet', pl: 'brak danych wczorajszych' },
  'digest.top': { uk: 'найдовше під загрозою: {region} — {minutes}', en: 'longest under threat: {region} — {minutes}', pl: 'najdłużej pod zagrożeniem: {region} — {minutes}' },
  'digest.calm': { uk: 'сьогодні регіони жили без тривог', en: 'regions lived without alerts today', pl: 'dziś regiony żyły bez alarmów' },
  'day.csvRegions': { uk: 'Області', en: 'Oblasts', pl: 'Obwody' },

  'map.eyebrow': {
    uk: 'МОНІТОРИНГ У РЕАЛЬНОМУ ЧАСІ',
    en: 'REAL-TIME MONITORING',
    pl: 'MONITORING W CZASIE RZECZYWISTYM',
  },
  'map.title': { uk: 'Карта областей', en: 'Map of oblasts', pl: 'Mapa obwodów' },
  'regions.count': { uk: '{count} {regions}', en: '{count} {regions}', pl: '{count} {regions}' },
  'map.tip.raions': {
    uk: 'Районів із тривогою: {n}',
    en: 'Districts under alert: {n}',
    pl: 'Rejony objęte alarmem: {n}',
  },
  'map.aria': {
    uk: 'Інтерактивна карта повітряних тривог України',
    en: 'Interactive air alert map of Ukraine',
    pl: 'Interaktywna mapa alarmów powietrznych Ukrainy',
  },
  'map.zoomIn': { uk: 'Збільшити масштаб', en: 'Zoom in', pl: 'Powiększ' },
  'map.dotsHint': {
    uk: 'Перемкнути заливку областей на крапки розміром з індекс небезпеки',
    en: 'Switch region fill to danger-sized dots',
    pl: 'Przełącz wypełnienie regionów na kropki zależne od zagrożenia',
  },
  'map.heatHint': { uk: 'Теплова мапа: колір області за індексом небезпеки', en: 'Heat map: oblast color by danger score', pl: 'Mapa cieplna: kolor obwodu według poziomu zagrożenia' },
  'map.modeReplayLocked': { uk: 'Режими мапи недоступні під час відтворення доби', en: 'Map modes are unavailable during day replay', pl: 'Tryby mapy są niedostępne podczas odtwarzania doby' },
  'map.heatLow': { uk: 'спокійно', en: 'calm', pl: 'spokojnie' },
  'map.heatHigh': { uk: 'небезпечно', en: 'dangerous', pl: 'niebezpiecznie' },
  'map.enterFull': { uk: 'Розгорнути мапу на весь екран (клавіша f)', en: 'Expand map to full screen (key f)', pl: 'Rozwiń mapę na pełny ekran (klawisz f)' },
  'map.exitFull': { uk: 'Сховати мапу з повного екрана (Escape)', en: 'Exit full-screen map (Escape)', pl: 'Zamknij pełnoekranową mapę (Escape)' },
  'map.zoomAria': { uk: 'Масштаб карти', en: 'Map zoom', pl: 'Skala mapy' },
  'map.zoomOut': { uk: 'Зменшити масштаб', en: 'Zoom out', pl: 'Pomniejsz' },
  'map.zoomReset': { uk: 'Показати всю карту', en: 'Show the whole map', pl: 'Pokaż całą mapę' },
  'map.zoomInHint': {
    uk: 'Збільшити (колесо миші вгору)',
    en: 'Zoom in (mouse wheel up)',
    pl: 'Powiększ (kółko myszy w górę)',
  },
  'map.zoomOutHint': {
    uk: 'Зменшити (колесо миші вниз)',
    en: 'Zoom out (mouse wheel down)',
    pl: 'Pomniejsz (kółko myszy w dół)',
  },
  'map.statsAria': {
    uk: 'Статистика активних загроз',
    en: 'Active threat statistics',
    pl: 'Statystyki aktywnych zagrożeń',
  },
  'rail.aria': { uk: 'Деталі регіону та лідери', en: 'Region details and leaders', pl: 'Szczegóły regionu i liderzy' },
  'rail.selected': { uk: 'Обрана область', en: 'Selected region', pl: 'Wybrany region' },
  'rail.empty': {
    uk: 'Клікни область на мапі — тут зʼявляться деталі, райони-вогнища та тренд.',
    en: 'Click a region on the map — details, hotspot raions and the trend will appear here.',
    pl: 'Kliknij region na mapie — pojawią się tu szczegóły, rejony zagrożenia i trend.',
  },
  'topbar.notify': { uk: 'Налаштування сповіщень', en: 'Notification settings', pl: 'Ustawienia powiadomień' },
  'topbar.feed': { uk: 'Стрічка змін і канал', en: 'Changes feed and channel', pl: 'Strumień zmian i kanał' },
  'drawer.aria': { uk: 'Висувна панель стрічки', en: 'Slide-out feed panel', pl: 'Wysuwany panel strumienia' },
  'drawer.title': { uk: 'СТРІЧКА ЗМІН', en: 'CHANGE FEED', pl: 'STRUMIEŃ ZMIAN' },
  'drawer.close': { uk: 'Закрити панель', en: 'Close panel', pl: 'Zamknij panel' },
  'map.alertsCount': { uk: 'ТРИВОГА {count}', en: 'ALERTS {count}', pl: 'ALARMY {count}' },
  'map.expand': { uk: 'Розгорнути (F)', en: 'Expand (F)', pl: 'Rozwiń (F)' },
  'map.collapse': { uk: 'Згорнути (Esc)', en: 'Collapse (Esc)', pl: 'Zwiń (Esc)' },
  'panel.countLine': { uk: 'РЕГІОНИ · {visible}/{total}', en: 'REGIONS · {visible}/{total}', pl: 'REGIONY · {visible}/{total}' },
  'selected.dangerLabel': { uk: 'Індекс небезпеки', en: 'Danger index', pl: 'Wskaźnik zagrożenia' },
  'rail.trendLabel': { uk: 'ТРЕНД ЗА 30 ХВ', en: '30-MIN TREND', pl: 'TREND Z 30 MIN' },
  'week.daysUtc': { uk: '7 днів · UTC', en: '7 days · UTC', pl: '7 dni · UTC' },
  'week.worstTag': { uk: 'найгірший', en: 'worst', pl: 'najgorszy' },
  'footer.source': { uk: 'ДЖЕРЕЛО: ОФІЦІЙНИЙ КАНАЛ ПОВІТРЯНИХ ТРИВОГ · ОНОВЛЕНО {time}', en: 'SOURCE: OFFICIAL AIR ALERT CHANNEL · UPDATED {time}', pl: 'ŹRÓDŁO: OFICJALNY KANAŁ ALARMÓW · AKTUALIZACJA {time}' },
  'map.current': { uk: 'ПОТОЧНИХ', en: 'CURRENT', pl: 'BIEŻĄCE' },
  'map.red': { uk: 'ЧЕРВОНИХ', en: 'RED', pl: 'CZERWONE' },
  'map.yellow': { uk: 'ЖОВТИХ', en: 'YELLOW', pl: 'ŻÓŁTE' },
  'map.partial': { uk: 'ЧАСТКОВИХ', en: 'PARTIAL', pl: 'CZĘŚCIOWE' },
  'map.today': { uk: 'СЬОГОДНІ', en: 'TODAY', pl: 'DZIŚ' },
  'map.todayHint': {
    uk: 'Сьогодні накопичено {today} тривоги-області; учора — {yesterday}',
    en: 'Today accumulated {today} of region-alerts; yesterday — {yesterday}',
    pl: 'Dziś naliczono {today} alarmów regionowych; wczoraj — {yesterday}',
  },
  'map.todayHintNew': {
    uk: 'Сьогодні накопичено {today} тривоги-області; вчорашньої звірки ще немає',
    en: 'Today accumulated {today} of region-alerts; no yesterday baseline yet',
    pl: 'Dziś naliczono {today} alarmów regionowych; brak wczorajszego odniesienia',
  },
  'map.redHint': {
    uk: 'Області з червоним рівнем загрози — всією областю або в окремих районах',
    en: 'Regions with a red threat level — oblast-wide or in some districts',
    pl: 'Obwody z czerwonym poziomem zagrożenia — w całym obwodzie lub w części rejonów',
  },
  'map.yellowHint': {
    uk: 'Області з жовтим рівнем загрози — всією областю або в окремих районах',
    en: 'Regions with a yellow threat level — oblast-wide or in some districts',
    pl: 'Obwody z żółtym poziomem zagrożenia — w całym obwodzie lub w części rejonów',
  },
  'map.partialHint': {
    uk: 'Області, де тривога охоплює лише окремі райони',
    en: 'Regions where the alert covers only some districts',
    pl: 'Obwody, w których alarm obejmuje tylko część rejonów',
  },
  'map.focusHint': {
    uk: 'Наблизити область (подвійний клік)',
    en: 'Zoom to region (double-click)',
    pl: 'Przybliż obwód (podwójne kliknięcie)',
  },

  'filter.typeAria': {
    uk: 'Фільтр за типом загрози',
    en: 'Filter by threat type',
    pl: 'Filtr według typu zagrożenia',
  },
  'filter.all': { uk: 'Усі', en: 'All', pl: 'Wszystkie' },
  'filter.air': { uk: 'Повітряні', en: 'Air', pl: 'Powietrzne' },
  'filter.other': { uk: 'Інші', en: 'Other', pl: 'Inne' },

  'legend.aria': { uk: 'Умовні позначення', en: 'Legend', pl: 'Legenda' },
  'legend.partial': { uk: 'Часткова (окремі райони)', en: 'Partial (some districts)', pl: 'Częściowy (część rejonów)' },
  'legend.clear': { uk: 'Не вказано джерелом', en: 'Not reported by source', pl: 'Nie wskazano w źródle' },
  'legend.loading': { uk: 'Завантаження', en: 'Loading', pl: 'Ładowanie' },
  'legend.noData': { uk: 'Немає даних', en: 'No data', pl: 'Brak danych' },
  'legend.intensity': {
    uk: 'Колір — тип загрози; насичений відтінок — червоний рівень, світлий — жовтий; сірий — даних немає',
    en: 'Colour is the threat type; saturated is red level, light is yellow; grey means no data',
    pl: 'Kolor to typ zagrożenia; nasycony odcień to poziom czerwony, jasny to żółty; szary oznacza brak danych',
  },

  'caveat': {
    uk: 'Мапа показує записи джерела, які можуть відставати від офіційних сповіщень; відсутність позначки не гарантує безпеки.',
    en: 'The map shows source records that may lag behind official alerts; a missing marker does not guarantee safety.',
    pl: 'Mapa pokazuje zapisy źródła, które mogą być opóźnione względem oficjalnych ostrzeżeń; brak oznaczenia nie gwarantuje bezpieczeństwa.',
  },

  'about.title': { uk: 'Про дані', en: 'About the data', pl: 'O danych' },
  'about.source': { uk: 'Джерело', en: 'Source', pl: 'Źródło' },
  'about.sourceBody': { uk: 'Карта отримує відкритий потік тривог з {source} і публікує знімки окремим циклом.', en: 'The map reads the public alert feed from {source} and publishes snapshots in a separate loop.', pl: 'Mapa pobiera publiczny strumień alarmów z {source} i publikuje migawki w osobnej pętli.' },
  'about.delay': { uk: 'Затримка', en: 'Delay', pl: 'Opóźnienie' },
  'about.delayBody': { uk: 'Між подією та позначкою на мапі проходить від кількох секунд до кількох хвилин. Якщо дані застаріли більше ніж на 4 хвилини, мапа показує попередження.', en: 'Between an event and a map marker there are seconds to minutes. If data is older than 4 minutes the map shows a staleness warning.', pl: 'Między zdarzeniem a oznaczeniem na mapie mija od sekund do minut. Gdy dane są starsze niż 4 minuty, mapa pokazuje ostrzeżenie o nieaktualności.' },
  'about.levels': { uk: 'Рівні', en: 'Levels', pl: 'Poziomy' },
  'about.levelsBody': { uk: 'Жовтий — загроза небезпеки, червоний — небезпека на місцевості. Запис без рівня рахується червоним на випадок неповних даних.', en: 'Yellow means a threat may exist, red means danger on the ground. A record without a level counts as red in case of incomplete data.', pl: 'Żółty oznacza możliwe zagrożenie, czerwony — niebezpieczeństwo w terenie. Wpis bez poziomu jest liczony jako czerwony na wypadek niepełnych danych.' },
  'about.score': { uk: 'Індекс небезпеки', en: 'Danger index', pl: 'Wskaźnik zagrożenia' },
  'about.scoreBody': { uk: 'Індекс 0–100 враховує кількість активних тривог, їх тип (радіаційна найважча), район чи область, і як довго тривга вже активна.', en: 'The 0–100 index weighs how many alerts are active, their kind (radiation counts heaviest), oblast or raion scope, and how long each alert has been running.', pl: 'Indeks 0–100 uwzględnia liczbę aktywnych alarmów, ich typ (najcięższy jest radiacyjny), zasięg obwodu lub rejonu oraz czas trwania alarmu.' },
  'about.privacy': { uk: 'Приватність', en: 'Privacy', pl: 'Prywatność' },
  'about.privacyBody': { uk: 'Улюблені області, нотатки, вигляди та історія зберігаються лише у вашому браузері. Жодної аналітики чи серверного обліку.', en: 'Favorites, notes, saved views and history stay in your browser only. No analytics, no server-side accounts.', pl: 'Ulubione regiony, notatki, widoki i historia pozostają wyłącznie w Twojej przeglądarce. Bez analityki i kont po stronie serwera.' },

  'selected.more': {
    uk: 'і ще {count} у цій області',
    en: 'and {count} more in this region',
    pl: 'i jeszcze {count} w tym obwodzie',
  },
  'selected.addFav': { uk: 'Додати до обраного', en: 'Add to favorites', pl: 'Dodaj do ulubionych' },
  'fav.note': { uk: 'Нотатка про область', en: 'Note about the oblast', pl: 'Notatka o obwodzie' },
  'selected.removeFav': { uk: 'Вилучити з обраного', en: 'Remove from favorites', pl: 'Usuń z ulubionych' },
  'selected.clear': { uk: 'Зняти вибір області', en: 'Clear region selection', pl: 'Wyczyść wybór obwodu' },
  'selected.raions': {
    uk: 'Тривога в районах ({districts})',
    en: 'Districts under alert ({districts})',
    pl: 'Rejony objęte alarmem ({districts})',
  },
  'selected.raionsHint': {
    uk: 'Область пофарбована частково: тривога лише в цих районах',
    en: 'The region is shaded partially: only these districts are under alert',
    pl: 'Obwód jest częściowo zacieniowany: alarm tylko w tych rejonach',
  },
  'selected.spark': { uk: 'Тривоги за останню годину', en: 'Alerts in the last hour', pl: 'Alarmy w ostatniej godzinie' },
  'selected.hours': { uk: 'Сьогодні за годинами ({zone})', en: 'Today by hour ({zone})', pl: 'Dziś wg godzin ({zone})' },
  'selected.hoursAria': {
    uk: 'Погодинна стрічка тривог області {region} за сьогодні',
    en: 'Hourly alert strip for region {region} today',
    pl: 'Godzinowy pasek alarmów regionu {region} za dziś',
  },
  'selected.drill': {
    uk: 'Тривоги по районах ({n})',
    en: 'Alerts by raion ({n})',
    pl: 'Alarmy w rejonach ({n})',
  },
  'selected.drillHint': {
    uk: 'Натисніть район, щоб підсвітити його на мапі',
    en: 'Click a raion to highlight it on the map',
    pl: 'Kliknij rejon, aby podświetlić go na mapie',
  },
  'selected.nearby': { uk: 'Найближчі області', en: 'Nearest regions', pl: 'Najbliższe obwody' },
  'selected.nearbyHint': {
    uk: 'Області відсортовані за відстанню центрів контурів на мапі',
    en: 'Regions sorted by the distance between their map outlines’ centers',
    pl: 'Obwody posortowane według odległości między środkami ich konturów na mapie',
  },
  'selected.nearbyGo': {
    uk: 'Перейти до {region}',
    en: 'Go to {region}',
    pl: 'Przejdź do {region}',
  },
  'selected.sessionsAria': {
    uk: 'Сесії тривог області {region} за сьогодні',
    en: 'Alert sessions for region {region} today',
    pl: 'Sesje alarmów regionu {region} za dziś',
  },
  'selected.sessionsMore': {
    uk: 'та {n} раніше',
    en: 'and {n} earlier',
    pl: 'oraz {n} wcześniej',
  },
  'compare.title': { uk: 'Порівняння', en: 'Compare', pl: 'Porównanie' },
  'compare.clear': { uk: 'Очистити', en: 'Clear', pl: 'Wyczyść' },
  'compare.add': { uk: 'Додати до порівняння', en: 'Add to comparison', pl: 'Dodaj do porównania' },
  'compare.remove': { uk: 'Прибрати з порівняння', en: 'Remove from comparison', pl: 'Usuń z porównania' },
  'compare.open': { uk: 'Показати {region} на мапі', en: 'Show {region} on the map', pl: 'Pokaż {region} na mapie' },
  'compare.danger': { uk: 'Індекс небезпеки просто зараз', en: 'Danger index right now', pl: 'Wskaźnik zagrożenia teraz' },
  'compare.today': { uk: 'Час тривоги сьогодні', en: 'Alert time today', pl: 'Czas alarmu dziś' },
  'compare.raions': { uk: 'Районів з тривогою', en: 'Raions under alert', pl: 'Rejony z alarmem' },
  'selected.sparkHint': {
    uk: 'Стовпчики показують активні тривоги щохвилини за останню годину; жовтий — жовтий рівень небезпеки',
    en: 'Bars show active alerts per minute over the last hour; yellow marks the yellow threat level',
    pl: 'Słupki pokazują aktywne alarmy na minutę z ostatniej godziny; żółty oznacza żółty poziom zagrożenia',
  },
  'selected.ongoing': { uk: 'Тривога безперервно: {duration}', en: 'Alert ongoing for: {duration}', pl: 'Alarm trwa nieprzerwanie: {duration}' },
  'selected.ongoingHint': { uk: 'Час від найдавнішої активної тривоги в області', en: 'Time since the oldest active alert in the region', pl: 'Czas od najstarszego aktywnego alarmu w obwodzie' },
  'selected.zoom': { uk: 'Наблизити область', en: 'Zoom to region', pl: 'Przybliż obwód' },
  'selected.copy': { uk: 'Копіювати зведення', en: 'Copy summary', pl: 'Kopiuj podsumowanie' },
  'selected.copied': { uk: 'Скопійовано', en: 'Copied', pl: 'Skopiowano' },
  'selected.share': { uk: 'Скопіювати посилання на цей стан мапи', en: 'Copy a link to this map state', pl: 'Skopiuj link do tego stanu mapy' },
  'selected.shareCopied': { uk: 'Посилання скопійовано', en: 'Link copied', pl: 'Link skopiowany' },

  'panel.eyebrow': { uk: 'ПЕРЕЛІК', en: 'LIST', pl: 'LISTA' },
  'panel.title': { uk: 'Регіони', en: 'Regions', pl: 'Regiony' },
  'panel.search': { uk: 'Знайти область або район', en: 'Search region or district', pl: 'Szukaj obwodu lub rejonu' },
  'panel.filterAll': { uk: 'Усі', en: 'All', pl: 'Wszystkie' },
  'panel.filterActive': { uk: 'Зі статусом', en: 'With status', pl: 'Ze statusem' },
  'panel.favorites': { uk: 'Обрані', en: 'Favorites', pl: 'Ulubione' },
  'panel.favStrip': { uk: 'Обрані регіони: стрибок на мапу', en: 'Favorite regions: jump to map', pl: 'Ulubione regiony: skok na mapę' },
  'panel.sortAria': { uk: 'Сортування списку регіонів', en: 'Region list sorting', pl: 'Sortowanie listy regionów' },
  'panel.sort.severity': { uk: 'За загрозою', en: 'By threat', pl: 'Wg zagrożenia' },
  'panel.sort.severityHint': { uk: 'Спершу області з тривогою, червоні попереду', en: 'Regions with alerts first, red ahead', pl: 'Najpierw regiony z alarmem, czerwone na górze' },
  'panel.sort.danger': { uk: 'За індексом', en: 'By danger index', pl: 'Wg wskaźnika' },
  'panel.sort.dangerHint': { uk: 'Спершу регіони з найвищим індексом небезпеки', en: 'Regions with the highest danger index first', pl: 'Regiony z najwyższym wskaźnikiem zagrożenia na górze' },
  'panel.sort.longest': { uk: 'За тривалістю', en: 'By duration', pl: 'Wg czasu trwania' },
  'panel.sort.longestHint': { uk: 'Спершу регіони, де тривога тече найдовше', en: 'Regions whose alert has run longest first', pl: 'Najpierw regiony z najdłuższym alarmem' },
  'panel.sort.name': { uk: 'За назвою', en: 'By name', pl: 'Wg nazwy' },
  'panel.sort.nameHint': { uk: 'Алфавітний порядок без урахування статусу', en: 'Alphabetical order ignoring status', pl: 'Kolejność alfabetyczna bez statusu' },
  'panel.dangerHint': { uk: 'Індекс небезпеки 0–100: рівень, тип, охоплення й тривалість тривоги', en: 'Danger index 0–100: level, threat type, coverage and alert duration', pl: 'Wskaźnik zagrożenia 0–100: poziom, rodzaj, zasięg i czas alarmu' },
  'panel.typesTitle': { uk: 'Типи тривог зараз', en: 'Alert types right now', pl: 'Rodzaje alarmów teraz' },
  'panel.filterAria': { uk: 'Фільтр регіонів', en: 'Region filter', pl: 'Filtr obwodów' },
  'panel.notifyAria': { uk: 'Налаштування сповіщень', en: 'Notification settings', pl: 'Ustawienia powiadomień' },
  'panel.notifications': { uk: 'Сповіщення', en: 'Notifications', pl: 'Powiadomienia' },
  'panel.notificationsOn': {
    uk: 'Сповіщення увімкнено',
    en: 'Notifications on',
    pl: 'Powiadomienia włączone',
  },
  'panel.notificationsOffHint': { uk: 'Увімкнути сповіщення', en: 'Enable notifications', pl: 'Włącz powiadomienia' },
  'panel.notificationsOnHint': { uk: 'Вимкнути сповіщення', en: 'Disable notifications', pl: 'Wyłącz powiadomienia' },
  'panel.csvHint': {
    uk: 'Експортувати відфільтровані загрози у CSV',
    en: 'Export filtered threats to CSV',
    pl: 'Eksportuj przefiltrowane zagrożenia do CSV',
  },
  'panel.favOnly': { uk: 'Лише обрані ({count})', en: 'Favorites only ({count})', pl: 'Tylko ulubione ({count})' },
  'panel.favOnlyHint': {
    uk: 'Реагувати лише на загрози в обраних регіонах',
    en: 'React only to threats in favorite regions',
    pl: 'Reaguj tylko na zagrożenia w ulubionych obwodach',
  },
  'panel.sound': { uk: 'Звук', en: 'Sound', pl: 'Dźwięk' },
  'panel.quiet': { uk: 'Тихі години', en: 'Quiet hours', pl: 'Godziny ciszy' },
  'panel.quietHint': {
    uk: 'З 23:00 до 07:00 не показувати тости, звук і пуші (історія лишається)',
    en: 'From 23:00 to 07:00 suppress toasts, sound and push notifications (history still recorded)',
    pl: 'Od 23:00 do 07:00 wycisza toasty, dźwięk i powiadomienia push (historia zostaje)',
  },
  'panel.soundHint': {
    uk: 'Звук і вібрація при новій загрозі',
    en: 'Sound and vibration on a new threat',
    pl: 'Dźwięk i wibracja przy nowym zagrożeniu',
  },
  'panel.notifyHint': {
    uk: 'Немає обраних регіонів, тож сповіщень не буде. Виберіть область на мапі й позначте зірочкою.',
    en: 'No favorite regions, so there will be no notifications. Pick a region on the map and mark it with a star.',
    pl: 'Brak ulubionych obwodów, więc nie będzie powiadomień. Wybierz obwód na mapie i oznacz go gwiazdką.',
  },
  'panel.empty': { uk: 'Область не знайдена', en: 'No region found', pl: 'Nie znaleziono obwodu' },
  'panel.source': { uk: 'Джерело: {source}', en: 'Source: {source}', pl: 'Źródło: {source}' },
  'panel.log': { uk: 'Журнал змін', en: 'Change log', pl: 'Dziennik zmian' },
  'panel.logNew': { uk: 'Нова загроза', en: 'New alert', pl: 'Nowy alarm' },
  'panel.logEnded': { uk: 'Загрозу знято', en: 'Alert cleared', pl: 'Alarm odwołany' },
  'panel.logEmpty': {
    uk: 'Зміни з’являться після наступного оновлення джерела.',
    en: 'Changes will appear after the next source refresh.',
    pl: 'Zmiany pojawią się po następnej aktualizacji źródła.',
  },
  'panel.logToday': { uk: 'Сьогодні', en: 'Today', pl: 'Dziś' },
  'panel.logYesterday': { uk: 'Учора', en: 'Yesterday', pl: 'Wczoraj' },
  'panel.logMore': { uk: 'Показати ще {n}', en: 'Show {n} more', pl: 'Pokaż jeszcze {n}' },
  'panel.logFilter.all': { uk: 'Усі', en: 'All', pl: 'Wszystkie' },
  'panel.logFilter.new': { uk: 'Нові', en: 'New', pl: 'Nowe' },
  'panel.logFilter.ended': { uk: 'Відбій', en: 'Ended', pl: 'Zakończone' },
  'panel.logFilterAria': { uk: 'Фільтр журналу подій', en: 'Activity log filter', pl: 'Filtr dziennika zdarzeń' },
  'panel.logSearch': { uk: 'Пошук у журналі…', en: 'Search the log…', pl: 'Szukaj w dzienniku…' },
  'panel.logNoMatches': {
    uk: 'Немає подій за вибраним фільтром',
    en: 'No events match the current filter',
    pl: 'Brak zdarzeń dla bieżącego filtra',
  },

  'level.red': { uk: 'Червона тривога', en: 'Red alert', pl: 'Czerwony alarm' },
  'level.yellow': { uk: 'Жовта тривога', en: 'Yellow alert', pl: 'Żółty alarm' },
  'levelWord.red': { uk: 'червоний', en: 'red', pl: 'czerwony' },
  'levelWord.yellow': { uk: 'жовтий', en: 'yellow', pl: 'żółty' },
  'level.word': { uk: 'рівень', en: 'level', pl: 'poziom' },

  'status.active': { uk: 'Є тривога або загроза', en: 'Alert or threat active', pl: 'Alarm lub zagrożenie aktywne' },
  'status.partial': {
    uk: 'Часткова тривога (окремі райони)',
    en: 'Partial alert (some districts)',
    pl: 'Częściowy alarm (część rejonów)',
  },
  'status.clear': { uk: 'У джерелі не зазначено', en: 'Not reported by source', pl: 'Nie wskazano w źródle' },
  'status.cleared': {
    uk: 'Відбій повітряної тривоги',
    en: 'Air raid alert all clear',
    pl: 'Odwołanie alarmu powietrznego',
  },
  'status.unknown': { uk: 'Немає даних', en: 'No data', pl: 'Brak danych' },

  'alertType.air': { uk: 'Повітряна тривога', en: 'Air alert', pl: 'Alarm powietrzny' },
  'alertType.artillery': {
    uk: 'Загроза артобстрілу',
    en: 'Artillery shelling threat',
    pl: 'Zagrożenie ostrzałem artyleryjskim',
  },
  'alertType.urban': { uk: 'Вуличні бої', en: 'Street fighting', pl: 'Walki uliczne' },
  'alertType.chemical': { uk: 'Хімічна загроза', en: 'Chemical threat', pl: 'Zagrożenie chemiczne' },
  'alertType.nuclear': { uk: 'Радіаційна небезпека', en: 'Radiation hazard', pl: 'Zagrożenie radiacyjne' },
  'alertType.other': { uk: 'Інша загроза', en: 'Other threat', pl: 'Inne zagrożenie' },

  'threatKind.air': { uk: 'Повітряна тривога', en: 'Air alert', pl: 'Alarm powietrzny' },
  'threatKind.artillery': { uk: 'Артобстріл', en: 'Artillery shelling', pl: 'Ostrzał artyleryjski' },
  'threatKind.urban': { uk: 'Вуличні бої', en: 'Street fighting', pl: 'Walki uliczne' },
  'threatKind.chemical': { uk: 'Хімічна загроза', en: 'Chemical threat', pl: 'Zagrożenie chemiczne' },
  'threatKind.radiation': { uk: 'Радіаційна небезпека', en: 'Radiation hazard', pl: 'Zagrożenie radiacyjne' },
  'threatKind.other': { uk: 'Інша загроза', en: 'Other threat', pl: 'Inne zagrożenie' },

  'notify.newCount': { uk: 'Нових загроз: {count}', en: 'New threats: {count}', pl: 'Nowe zagrożenia: {count}' },
  'notify.threat': { uk: 'Загроза: {location}', en: 'Threat: {location}', pl: 'Zagrożenie: {location}' },
  'notify.summary': { uk: '{location}: {type} · {level}', en: '{location}: {type} · {level}', pl: '{location}: {type} · {level}' },
  'notify.more': {
    uk: 'і ще {count} — відкрийте мапу',
    en: 'and {count} more — open the map',
    pl: 'i jeszcze {count} — otwórz mapę',
  },

  'csv.location': { uk: 'Місце', en: 'Location', pl: 'Miejsce' },
  'csv.threat': { uk: 'Загроза', en: 'Threat', pl: 'Zagrożenie' },
  'csv.level': { uk: 'Рівень', en: 'Level', pl: 'Poziom' },
  'csv.started': { uk: 'Початок за джерелом', en: 'Started (source)', pl: 'Początek (źródło)' },
  'csv.duration': { uk: 'Тривалість за джерелом', en: 'Duration (source)', pl: 'Czas trwania (źródło)' },

  'theme.aria': { uk: 'Тема оформлення', en: 'Color theme', pl: 'Motyw kolorystyczny' },
  'theme.mode.auto': { uk: 'Тема за системою (натисніть для світлої)', en: 'Follow system theme (click for light)', pl: 'Motyw systemowy (kliknij dla jasnego)' },
  'theme.mode.light': { uk: 'Світла тема (натисніть для темної)', en: 'Light theme (click for dark)', pl: 'Jasny motyw (kliknij dla ciemnego)' },
  'theme.mode.dark': { uk: 'Темна тема (натисніть для системної)', en: 'Dark theme (click for system)', pl: 'Ciemny motyw (kliknij dla systemowego)' },
  'palette.default': { uk: 'Звичайна паліта видів тривог', en: 'Default threat-kind palette', pl: 'Domyślna paleta rodzajów alarmów' },
  'palette.cb': { uk: 'Паліта для людей із дальтонізмом', en: 'Color-blind friendly palette', pl: 'Paleta przyjazna daltonistom' },
  'palette.hint': { uk: 'Перемкнути паліту видів тривог на сумісну з дальтонізмом', en: 'Toggle the color-blind friendly threat palette', pl: 'Przełącz paletę alarmów przyjazną daltonistom' },

  'toast.new': { uk: 'Нова тривога', en: 'New alert', pl: 'Nowy alarm' },
  'toast.ended': { uk: 'Відбій тривоги', en: 'Alert ended', pl: 'Alarm odwołany' },
  'toast.dismiss': { uk: 'Закрити сповіщення', en: 'Dismiss notification', pl: 'Zamknij powiadomienie' },
  'toast.andMore': { uk: 'і ще {count}', en: 'and {count} more', pl: 'i jeszcze {count}' },

  'panel.copySummary': { uk: 'Копіювати зведення', en: 'Copy summary', pl: 'Kopiuj podsumowanie' },
  'panel.copySummaryHint': {
    uk: 'Скопіювати текстовий огляд активних тривог із посиланням на мапу',
    en: 'Copy a text overview of active alerts with a link to the map',
    pl: 'Kopiuj tekstowe podsumowanie aktywnych alarmów z linkiem do mapy',
  },
  'panel.searchHint': { uk: 'Пошук області чи району (клавіша /)', en: 'Search regions and districts ( / key)', pl: 'Szukaj obwodów i rejonów (klawisz /)' },
  'panel.raionHits': { uk: 'Знайдені райони', en: 'Matching districts', pl: 'Znalezione rejony' },

  'panel.image': { uk: 'PNG', en: 'PNG', pl: 'PNG' },
  'panel.imageHint': {
    uk: 'Зберегти те, що зараз на мапі, як PNG-картку',
    en: 'Save what the map shows right now as a PNG card',
    pl: 'Zapisz to, co mapa pokazuje teraz, jako kartę PNG',
  },
  'panel.imageBusy': { uk: 'Малюю PNG…', en: 'Drawing PNG…', pl: 'Rysuję PNG…' },
  'panel.imageError': {
    uk: 'Браузер не дав малюнок — спробуйте ще раз',
    en: 'The browser did not produce the image — try again',
    pl: 'Przeglądarka nie dała obrazu — spróbuj ponownie',
  },
  'image.received': { uk: 'ЗНІМОК {time}', en: 'SNAPSHOT {time}', pl: 'ZRZUT {time}' },
  'image.counts': {
    uk: 'ЧЕРВОНИХ {red} · ЖОВТИХ {yellow}',
    en: 'RED {red} · YELLOW {yellow}',
    pl: 'CZERWONE {red} · ŻÓŁTE {yellow}',
  },
  'image.source': {
    uk: 'alert.ukraine.map · дані UkraineAlarm',
    en: 'alert.ukraine.map · data from UkraineAlarm',
    pl: 'alert.ukraine.map · dane UkraineAlarm',
  },
  'panel.clearSearch': { uk: 'Очистити пошук', en: 'Clear search', pl: 'Wyczyść wyszukiwanie' },
  'panel.shortcuts': {
    uk: '+ / − масштаб · 0 вся мапа · / пошук · Esc зняти вибір',
    en: '+ / − zoom · 0 whole map · / search · Esc clear selection',
    pl: '+ / − powiększenie · 0 cała mapa · / szukaj · Esc wyczyść wybór',
  },

  'footer.disclaimer': {
    uk: 'Це інформаційна мапа, не офіційне сповіщення. У разі тривоги дотримуйтеся вказівок місцевої влади та прямуйте в укриття.',
    en: 'This is an informational map, not an official alert. During an alert, follow local authorities’ instructions and go to a shelter.',
    pl: 'To mapa informacyjna, a nie oficjalne ostrzeżenie. W razie alarmu postępuj zgodnie z poleceniami władz lokalnych i udaj się do schronu.',
  },
  'footer.borders': { uk: 'Межі:', en: 'Borders:', pl: 'Granice:' },
  'footer.data': { uk: 'Дані:', en: 'Data:', pl: 'Dane:' },
  'footer.alarmSource': {
    uk: 'Дані тривог — UkraineAlarm',
    en: 'Alert data — UkraineAlarm',
    pl: 'Dane alarmów — UkraineAlarm',
  },
  'footer.widget': {
    uk: 'Віджет для свого сайту',
    en: 'Widget for your site',
    pl: 'Widżet na Twoją stronę',
  },
} as const satisfies Record<string, Record<Language, string>>

export type MessageKey = keyof typeof messages

export function translate(lang: Language, key: MessageKey, params?: Record<string, string | number>) {
  let text: string = messages[key][lang]
  if (params) {
    for (const [name, value] of Object.entries(params)) text = text.replaceAll(`{${name}}`, String(value))
  }
  return text
}

const pluralRules: Record<Language, Intl.PluralRules> = {
  uk: new Intl.PluralRules('uk-UA'),
  en: new Intl.PluralRules('en-GB'),
  pl: new Intl.PluralRules('pl-PL'),
}

const regionWords: Record<Language, { nominative: [string, string, string]; locative: [string, string, string]; genitive: [string, string, string] }> = {
  uk: {
    nominative: ['регіон', 'регіони', 'регіонів'],
    locative: ['регіоні', 'регіонах', 'регіонах'],
    genitive: ['регіону', 'регіонів', 'регіонів'],
  },
  en: {
    nominative: ['region', 'regions', 'regions'],
    locative: ['region', 'regions', 'regions'],
    genitive: ['region', 'regions', 'regions'],
  },
  pl: {
    nominative: ['region', 'regiony', 'regionów'],
    locative: ['regionie', 'regionach', 'regionach'],
    genitive: ['regionu', 'regionów', 'regionów'],
  },
}

const districtWords: Record<Language, [string, string, string]> = {
  uk: ['район', 'райони', 'районів'],
  en: ['district', 'districts', 'districts'],
  pl: ['rejon', 'rejony', 'rejonów'],
}

function pluralIndex(lang: Language, count: number) {
  const category = pluralRules[lang].select(count)
  return category === 'one' ? 0 : category === 'few' ? 1 : 2
}

export function regionWord(lang: Language, count: number, form: 'nominative' | 'locative' | 'genitive' = 'nominative') {
  return regionWords[lang][form][pluralIndex(lang, count)]
}

export function districtWord(lang: Language, count: number) {
  return districtWords[lang][pluralIndex(lang, count)]
}

const regionTitlesEn: Record<string, string> = {
  cherkasy: 'Cherkasy Oblast',
  chernihiv: 'Chernihiv Oblast',
  chernivtsi: 'Chernivtsi Oblast',
  crimea: 'Autonomous Republic of Crimea',
  dnipropetrovsk: 'Dnipropetrovsk Oblast',
  donetsk: 'Donetsk Oblast',
  'ivano-frankivsk': 'Ivano-Frankivsk Oblast',
  kharkiv: 'Kharkiv Oblast',
  kherson: 'Kherson Oblast',
  khmelnytskyi: 'Khmelnytskyi Oblast',
  kirovohrad: 'Kirovohrad Oblast',
  kyiv: 'Kyiv Oblast',
  'kyiv-city': 'Kyiv city',
  luhansk: 'Luhansk Oblast',
  lviv: 'Lviv Oblast',
  mykolaiv: 'Mykolaiv Oblast',
  odessa: 'Odesa Oblast',
  poltava: 'Poltava Oblast',
  rivne: 'Rivne Oblast',
  sumy: 'Sumy Oblast',
  ternopil: 'Ternopil Oblast',
  vinnytsia: 'Vinnytsia Oblast',
  volyn: 'Volyn Oblast',
  zakarpattia: 'Zakarpattia Oblast',
  zaporizhia: 'Zaporizhzhia Oblast',
  zhytomyr: 'Zhytomyr Oblast',
}

const regionTitlesPl: Record<string, string> = {
  cherkasy: 'Obwód czerkaski',
  chernihiv: 'Obwód czernihowski',
  chernivtsi: 'Obwód czerniowiecki',
  crimea: 'Autonomiczna Republika Krymu',
  dnipropetrovsk: 'Obwód dniepropetrowski',
  donetsk: 'Obwód doniecki',
  'ivano-frankivsk': 'Obwód iwanofrankiwski',
  kharkiv: 'Obwód charkowski',
  kherson: 'Obwód chersoński',
  khmelnytskyi: 'Obwód chmielnicki',
  kirovohrad: 'Obwód kirowohradzki',
  kyiv: 'Obwód kijowski',
  'kyiv-city': 'Miasto Kijów',
  luhansk: 'Obwód ługański',
  lviv: 'Obwód lwowski',
  mykolaiv: 'Obwód mikołajowski',
  odessa: 'Obwód odeski',
  poltava: 'Obwód połtawski',
  rivne: 'Obwód rówieński',
  sumy: 'Obwód sumski',
  ternopil: 'Obwód tarnopolski',
  vinnytsia: 'Obwód winnicki',
  volyn: 'Obwód wołyński',
  zakarpattia: 'Obwód zakarpacki',
  zaporizhia: 'Obwód zaporoski',
  zhytomyr: 'Obwód żytomierski',
}

export function regionTitle(lang: Language, regionId: string, fallback: string) {
  if (lang === 'en') return regionTitlesEn[regionId] ?? fallback
  if (lang === 'pl') return regionTitlesPl[regionId] ?? fallback
  return fallback
}

const alertTypeKeys: Record<string, MessageKey> = {
  'Повітряна тривога': 'alertType.air',
  'Загроза артобстрілу': 'alertType.artillery',
  'Вуличні бої': 'alertType.urban',
  'Хімічна загроза': 'alertType.chemical',
  'Радіаційна небезпека': 'alertType.nuclear',
  'Інша загроза': 'alertType.other',
}

export function alertTypeLabel(lang: Language, type: string) {
  const key = alertTypeKeys[type.trim()]
  return key ? translate(lang, key) : type
}

export function formatDateTime(lang: Language, iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.valueOf())) return ''
  return new Intl.DateTimeFormat(locales[lang], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  }).format(date)
}

export function formatClock(lang: Language, iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.valueOf())) return ''
  return new Intl.DateTimeFormat(locales[lang], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Europe/Kyiv',
  }).format(date)
}

const durationUnits: Record<Language, { day: string; hour: string; minute: string; second: string }> = {
  uk: { day: 'д', hour: 'год', minute: 'хв', second: 'с' },
  en: { day: 'd', hour: 'h', minute: 'min', second: 's' },
  pl: { day: 'd', hour: 'godz.', minute: 'min', second: 's' },
}

// Свіжість знімка показуємо скороченими одиницями: вони не відмінюються і ліпляться в один рядок.
export function formatAge(lang: Language, seconds: number) {
  const units = durationUnits[lang]
  const total = Math.max(0, Math.floor(seconds))
  if (total < 60) return `${total} ${units.second}`
  const minutes = Math.floor(total / 60)
  if (minutes < 60) return `${minutes} ${units.minute}`
  return `${Math.floor(minutes / 60)} ${units.hour}`
}

export function formatMinutes(lang: Language, minutes: number) {
  const units = durationUnits[lang]
  const total = Math.max(0, Math.floor(minutes))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const rest = total % 60
  const parts: string[] = []
  if (days) parts.push(`${days} ${units.day}`)
  if (hours) parts.push(`${hours} ${units.hour}`)
  if (rest || parts.length === 0) parts.push(`${rest} ${units.minute}`)
  return parts.join(' ')
}

export function formatDuration(lang: Language, iso: string) {
  const startedAt = new Date(iso).getTime()
  if (!Number.isFinite(startedAt)) return ''
  return formatMinutes(lang, (Date.now() - startedAt) / 60_000)
}

