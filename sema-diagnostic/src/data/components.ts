/* ============================================================
   База компонентов (component cards).
   ВАЖНО: «высохший/вздутый конденсатор» программно НЕ
   диагностируется — только физический осмотр и измерения
   ESR/ёмкости. Это отражено в каждой соответствующей карте.
   ============================================================ */

export interface ComponentCard {
  id: string;
  name: string;
  category: 'cooling' | 'power' | 'memory' | 'storage' | 'board' | 'battery';
  purpose: string;               // назначение
  failureModes: string[];        // типовые отказы
  symptoms: string[];            // симптомы (что видит панель/пользователь)
  checkMethods: string[];        // методы проверки
  softwareDiagnosable: boolean;  // можно ли диагностировать программно
  physicalOnlyNote?: string;     // если нужна офлайн-диагностика
  tools: string[];               // инструменты
  repair: string[];              // ремонт/замена
  docs: { datasheet?: string; boardview?: string; schematic?: string; illustration?: string };
}

export const COMPONENT_CARDS: ComponentCard[] = [
  {
    id: 'cc-paste', name: 'Термопаста / термопрокладки', category: 'cooling',
    purpose: 'Перенос тепла от кристалла CPU/GPU к радиатору; прокладки — на VRM/VRAM.',
    failureModes: ['Высыхание/помпаут-эффект', 'Трещины контакта', 'Неправильная толщина прокладок'],
    symptoms: ['Рост дельты T при той же нагрузке', 'Частые PROCHOT', 'Пиковые скачки температуры'],
    checkMethods: ['Косвенно: тренд температур + стресс-тест с логом', 'Прямая проверка только при разборе: осмотр слоя, протирка'],
    softwareDiagnosable: true,
    physicalOnlyNote: 'Само состояние пасты видно только при разборке.',
    tools: ['Стресс-тест с контролем T', 'Тепловизор (опционально)'],
    repair: ['Очистка изопропанолом', 'Нанесение качественной пасты/фазового перехода', 'Подбор толщины прокладок по зазору'],
    docs: { illustration: 'assets/cards/thermal-paste.svg' },
  },
  {
    id: 'cc-fan-cpu', name: 'Вентилятор CPU', category: 'cooling',
    purpose: 'Продув радиатора; управляется ШИМ от EC по таблице температур.',
    failureModes: ['Износ подшипника', 'Загрязнение крыльчатки', 'Обрыв тахо-линии', 'Заклинивание'],
    symptoms: ['Шум/вибрация', 'Нулевые или ложные обороты в датчике', 'Перегрев при высоких оборотах'],
    checkMethods: ['Тахо-канал (об/мин)', 'ШИМ-разгон вне панели', 'Замер тока потребления вентилятора'],
    softwareDiagnosable: true,
    tools: ['Мультиметр (ток)', 'Прогон duty 0–100%'],
    repair: ['Чистка', 'Замена по part-number (3/4-pin PWM)'],
    docs: { datasheet: 'Noctua/Chino fan spec (пример)', illustration: 'assets/cards/fan.svg' },
  },
  {
    id: 'cc-heatsink', name: 'Радиатор / тепловая трубка', category: 'cooling',
    purpose: 'Отвод и рассеивание тепла; heatpipe переносит тепло к ламелям.',
    failureModes: ['Забиление пылью', 'Разгерметизация heatpipe', 'Погнутые ламели'],
    symptoms: ['Слабый поток тёплого воздуха при горячем CPU', 'Равномерный перегрев обоих чипов'],
    checkMethods: ['Осмотр ламелей', 'Тактильная/тепловизор оценка выхлопа', 'Разбор при подозрении на heatpipe'],
    softwareDiagnosable: false,
    physicalOnlyNote: 'Требуется визуальный контроль и продувка.',
    tools: ['Сжатый воздух', 'Тепловизор'],
    repair: ['Продувка', 'Замена модуля охлаждения'],
    docs: { illustration: 'assets/cards/heatsink.svg' },
  },
  {
    id: 'cc-vr-core', name: 'VRM / цепи питания CPU', category: 'power',
    purpose: 'Понижающие преобразователи (PWM-контроллер + MOSFET + дроссель + конденсаторы) для VCORE.',
    failureModes: ['Пробой MOSFET', 'Деградация электролитических/полимерных конденсаторов', 'Дрейф осциллятора контроллера', 'Подгорание токопроводящих дорожек'],
    symptoms: ['MCE/WHEA под нагрузкой', 'Просадки VCORE (видно осциллографом)', 'Перезагрузки без кода', 'Локальный нагрев зоны VRM'],
    checkMethods: ['Осциллограф по VCORE под нагрузкой', 'Тепловизор зоны VRM', 'ESR/ёмкость конденсаторов ВЫПАЙВАЯ или in-circuit с поправкой', 'Замер пульсаций'],
    softwareDiagnosable: false,
    physicalOnlyNote: 'Конденсаторы (в т.ч. «высохшие») НЕ диагностируются программно: обязательны осмотр (течь, вздутие) и измерение ESR/ёмкости LCR-метром.',
    tools: ['Осциллограф', 'LCR/ESR-метр', 'Тепловизор', 'Паяльная станция'],
    repair: ['Замена MOSFET/драйверов', 'Переборка выходных конденсаторов (Low-ESR, подходящийripple current)', 'Восстановление дорожек'],
    docs: { datasheet: 'PWM-контроллер: ISL95xxx / RT8xxx (по плате)', boardview: 'boardview модели шасси', illustration: 'assets/cards/vrm.svg' },
  },
  {
    id: 'cc-dc-jack', name: 'DC-джек / вход питания', category: 'power',
    purpose: 'Ввод внешнего питания 19–20 В (или USB-C PD контроллер).',
    failureModes: ['Механический износ гнезда', 'Оплавление контактов', 'Обрыв минусовой линии', 'Деградация предохранителя/MOSFET защиты'],
    symptoms: ['Питание пропадает при покачивании', 'Просадки канала Vin', 'Нет зарядки/работы от сети'],
    checkMethods: ['Проверка напряжения прямо на контактах платы', 'Прозвон джека', 'Инспекция оплавлений'],
    softwareDiagnosable: true,
    physicalOnlyNote: 'Качество контакта подтверждается мультиметром/осмотром.',
    tools: ['Мультиметр', 'Паяльник/станция'],
    repair: ['Замена/перепайка джека', 'Ремонт проводного удлинителя-адаптера', 'Замена PD-контроллера (для USB-C)'],
    docs: { schematic: 'input protection section (OVP, fuse, load switch)', illustration: 'assets/cards/dc-jack.svg' },
  },
  {
    id: 'cc-charger', name: 'Адаптер питания', category: 'power',
    purpose: 'Источник 19–20 В / USB-C PD; сигнальный ID-пин или договор PD.',
    failureModes: ['Вздутые конденсторы вторички (только измерение!)', 'Деградация эл. компонентов первички', 'Обрыв кабеля у штекера', 'Некорректный ID-резистор'],
    symptoms: ['Ноутбук снижает производительность («только базовая частота»)', 'Перемежающееся питание', 'Перегрев корпуса БП'],
    checkMethods: ['Замер ХХ и под нагрузкой (резистор/электронная нагрузка)', 'Осциллограф: пульсации', 'Проверка ID-пина'],
    softwareDiagnosable: false,
    physicalOnlyNote: 'Состояние конденсаторов БП — только вскрытие + ESR/ёмкость.',
    tools: ['Мультиметр', 'Электронная нагрузка', 'Осциллограф'],
    repair: ['Замена на оригинал/сертифицированный аналог (безопаснее ремонта HV-части)'],
    docs: { illustration: 'assets/cards/charger.svg' },
  },
  {
    id: 'cc-battery', name: 'Батарея (Li-ion сборка)', category: 'battery',
    purpose: 'Автономное питание; контроллер SMBus считает ёмкость/циклы/защиты.',
    failureModes: ['Деградация ячеек', 'Балансировка рассогласована', 'Вздутие', 'Отказ контроллера/термистора', 'Окисление коннектора'],
    symptoms: ['Падение Full Charge Capacity', 'Быстрый разряд', 'Горячий блок при заряде', 'Вздутие корпуса/трекинг тачпада'],
    checkMethods: ['powercfg /batteryreport', 'WMI BatteryStatus', 'Замер напряжения каждой ячейки (снятая сборка)', 'Внутреннее сопротивление ячеек'],
    softwareDiagnosable: true,
    physicalOnlyNote: 'ВЗДУТУЮ батарею эксплуатировать нельзя — утилизация.',
    tools: ['Мультиметр', 'iMax/B6 (для банок)'],
    repair: ['Перепайка банок (только со знанием BMS!)', 'Замена сборки целиком (рекомендуется)'],
    docs: { datasheet: 'BQ40z50 / SH88 (SMBus battery gauge)', illustration: 'assets/cards/battery.svg' },
  },
  {
    id: 'cc-hdd', name: 'HDD (магнитный диск)', category: 'storage',
    purpose: 'Ёмкий накопитель; SMART отслеживает переназначения и ошибки каналов.',
    failureModes: ['Осыпание head/media', 'Залипание головок', 'Отказ мотора шпинделя', 'Пробои PCB'],
    symptoms: ['ID 5/197/198 > 0 и растут', 'Клацающий звук', 'Долгие зависания при чтении', 'Disk 51/volmgr 161 в журнале'],
    checkMethods: ['smartctl -a динамика', 'Поверхностный скан ПОСЛЕ бэкапа', 'Прослушивание'],
    softwareDiagnosable: true,
    tools: ['smartmontools', 'Victoria/MHDD', 'ddrescue'],
    repair: ['Как правило — замена; low-level операции рискованны'],
    docs: { datasheet: 'Seagate STC-LD spec (пример)' },
  },
  {
    id: 'cc-ssd-nvme', name: 'SSD NVMe', category: 'storage',
    purpose: 'Быстрый накопитель PCIe; wear leveling, TBW, thermal throttling.',
    failureModes: ['Износ NAND (TBW)', 'Отказ контролера (внезапная потеря устройства)', 'Перегрев (дроттлинг)', 'Деградация паяных контактов M.2'],
    symptoms: ['Снижение доступной ёмкости/скорости', 'Event 11 nvme reset', 'WHEA PCIe Event 19', 'Пропажа диска из BIOS'],
    checkMethods: ['nvme smart-log / health', 'Стресс- fio с логом температур', 'Тест в другом слоте/ПК'],
    softwareDiagnosable: true,
    tools: ['smartmontools (nvme)', 'fio'],
    repair: ['Замена (неремонтопригоден); при контактной проблеме — чистка/притяжка', ],
    docs: { datasheet: 'Samsung PM981 spec (пример)' },
  },
  {
    id: 'cc-ram-dimm', name: 'Модули памяти SO-DIMM/DIMM', category: 'memory',
    purpose: 'Оперативная память; SPD описывает профили JEDEC/XMP.',
    failureModes: ['Дефект DRAM-банок', 'Отказ PMIC (DDR5)', 'Окисление контактов', 'Недогрев/перегрев припоя (распаянные)'],
    symptoms: ['Ошибки MemTest по адресам', 'BSOD 0x124/0x1A (MCE)', 'Неопознанная часть объёма', 'Рассогласование частот'],
    checkMethods: ['MemTest86 по одной планке', 'Swap-тест: адреса следуют за DIMM?', 'Чтение SPD'],
    softwareDiagnosable: true,
    tools: ['MemTest86', 'SpdReader'],
    repair: ['Замена планки (RMA)', 'Ребол/замена банок — только сервис'],
    docs: { datasheet: 'Micron/Samsung DRAM component spec' },
  },
  {
    id: 'cc-nvme-slot', name: 'Слот M.2 / PCIe-линии', category: 'board',
    purpose: 'Физический и электрический интерфейс NVMe/Wi-Fi.',
    failureModes: ['Грязь/окисление концевиков', 'Трещины пайки слота', 'Обрыв дифференциальных пар', 'Погнутые контакты'],
    symptoms: ['WHEA Event 19 на конкретное устройство', 'Устройство пропадает от вибрации/нагрева'],
    checkMethods: ['Осмотр слота (лупа)', 'Перестановка устройства', 'Осциллограф/TDR по парам (сервис)'],
    softwareDiagnosable: false,
    physicalOnlyNote: 'Требуется оптический и измерительный контроль.',
    tools: ['Микроскоп', 'Осциллограф'],
    repair: ['Чистка', 'Замена слота/восстановление линий'],
    docs: { boardview: 'boardview шасси', schematic: 'PCIe routing guidelines Intel' },
  },
  {
    id: 'cc-sata-cable', name: 'SATA-кабель / коннектор', category: 'storage',
    purpose: 'Линия передачи данных между диском и контроллером.',
    failureModes: ['Излом жил', 'Плохой контакт', 'Наводки от силовых жгутов'],
    symptoms: ['ID 199 CRC растёт', 'Диск выпадает из AHCI'],
    checkMethods: ['Замена кабеля — delta счётчика', 'Осмотр замка разъёма'],
    softwareDiagnosable: true,
    tools: ['Запасной кабель'],
    repair: ['Замена кабеля/коннектора'],
    docs: {},
  },
];

export function cardById(id: string): ComponentCard | undefined {
  return COMPONENT_CARDS.find((c) => c.id === id);
}
