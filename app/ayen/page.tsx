import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { JsonLd, SITE } from "@/components/YapisalVeri";
import SikSorulanSorular, { sssYapisalVeri, type Sss } from "@/components/SikSorulanSorular";
import { dilAlternatifleri, yol, type Dil } from "@/lib/dil";
import { dilAl } from "@/lib/dil-sunucu";

// -----------------------------------------------------------------------------
// AYEN ALÜMİNYUM RADYATÖR SAYFASI (/ayen)
// Değerler Ayen 2027 ürün kataloğundan alınmıştır (dilim başına ısıl güç: Δt 60, 90/70/20 °C).
// Görseller kataloğun ürün sayfalarından kesildi: public/ayen/
// Katalog PDF'i (e-postayla da gönderilebilen sıkıştırılmış sürüm): public/kataloglar/ayen-urun-katalogu-2027.pdf
// -----------------------------------------------------------------------------

export const dynamic = "force-dynamic";

const KATALOG = "/kataloglar/ayen-urun-katalogu-2027.pdf";


// [ad, görsel, dilim genişliği mm, kalınlık mm, yükseklik aralığı, 600 mm yükseklikte dilim başına W]
const PANEL: [string, string, number, number, string, number][] = [
  ["Class", "class", 100, 40, "270 – 1870", 151],
  ["Orkide", "orkide", 80, 40, "270 – 1870", 137],
  ["Lale", "lale", 50, 40, "270 – 1875", 100],
  ["Alya", "alya", 100, 60, "285 – 1885", 163],
  ["Electra", "electra", 100, 60, "285 – 1885", 163],
  ["Anka", "anka", 50, 60, "285 – 1885", 98],
  ["Heka", "heka", 50, 60, "285 – 1885", 98],
  ["Açelya", "acelya", 100, 50, "270 – 1870", 151],
  ["Akasya", "akasya", 100, 50, "270 – 1870", 151],
];

// Kaç dilim tablosu: aynı dilim gücündeki modeller gruplanır (600 mm, Δt 60)
const DILIM_GRUPLARI: [number, string[]][] = Array.from(
  PANEL.reduce((m, [ad, , , , , w]) => m.set(w, [...(m.get(w) ?? []), ad]), new Map<number, string[]>())
).sort((a, b) => a[0] - b[0]);
const ODA_ISI_KAYBI = [1000, 1500, 2000, 2500, 3000];

// [ad, görsel, yükseklik aralığı mm] — yükseklik boşsa dekoratif model (katalogda ölçü tablosu yok)
const HAVLUPAN: [string, string, string][] = [
  ["Stil", "stil", "690 – 1600"],
  ["Rigel", "rigel", "700 – 1665"],
  ["Elit", "elit", "700 – 1665"],
  ["Capella", "capella", "700 – 1700"],
  ["Luna", "luna", "670 – 1720"],
  ["Vega", "vega", "670 – 1720"],
  ["Venüs", "venus", "740 – 1770"],
  ["Spica", "spica", "680 – 1800"],
  ["Star", "star", "705 – 1715"],
  // 2027 kataloğuyla gelen dekoratif modeller
  ["Castor", "castor", ""],
  ["Zambak", "zambak", ""],
  ["Leylak", "leylak", ""],
  ["Begonvil", "begonvil", ""],
  ["Yasemin", "yasemin", ""],
];


// Renk kartelası (renkler katalogdaki örneklerden alınmıştır, ekranda yaklaşık görünür)
const RENKLER: [string, string][] = [
  ["RAL 1001", "#C6A472"], ["RAL 1003", "#F89D18"], ["RAL 1013", "#DCD2B8"], ["RAL 1015", "#E0C8A3"], ["RAL 1019", "#94806A"],
  ["RAL 1023", "#F6AD19"], ["RAL 1028", "#F78D1F"], ["RAL 1036", "#6F5636"], ["RAL 2004", "#E74C1D"], ["RAL 3002", "#971F29"],
  ["RAL 3015", "#D38C9D"], ["RAL 3020", "#BC2324"], ["RAL 4010", "#B72F7D"], ["RAL 5010", "#215283"], ["RAL 5012", "#3A8BB9"],
  ["RAL 5013", "#1C3153"], ["RAL 5014", "#5B7793"], ["RAL 5024", "#5D8FA7"], ["RAL 6003", "#424935"], ["RAL 6011", "#5D7652"],
  ["RAL 6017", "#4D7E3F"], ["RAL 6019", "#ACCF9E"], ["RAL 6020", "#2C3829"], ["RAL 6021", "#7A946D"], ["RAL 7004", "#8D8F90"],
  ["RAL 7006", "#655C52"], ["RAL 7010", "#49514C"], ["RAL 7012", "#495154"], ["RAL 7013", "#47433A"], ["RAL 7016", "#2D3439"],
  ["RAL 7022", "#3E3E3A"], ["RAL 7024", "#393E45"], ["RAL 7030", "#828178"], ["RAL 7032", "#A7A693"], ["RAL 7034", "#817B62"],
  ["RAL 7035", "#B9BEB8"], ["RAL 7037", "#6A6F6F"], ["RAL 7039", "#5B5A53"], ["RAL 7040", "#8A9396"], ["RAL 7043", "#424646"],
  ["RAL 7044", "#A9A99B"], ["RAL 8002", "#6A3E35"], ["RAL 8016", "#3E201B"], ["RAL 9001", "#E3DAC5"], ["RAL 9002", "#CFCFBF"],
  ["RAL 9003", "#EBECEB"], ["RAL 9005", "#0D0E0F"], ["RAL 9006", "#939594"], ["RAL 9007", "#777975"], ["RAL 9010", "#ECE8D7"],
  ["RAL 9016", "#EDECE2"], ["RAL 9018", "#BDC3B8"],
  ["Gold", "linear-gradient(180deg,#f6e48a,#d6a93a 55%,#b9801f)"],
  ["Açık ahşap", "repeating-linear-gradient(100deg,#c26124 0 6px,#a9521d 6px 9px)"],
  ["Koyu ahşap", "repeating-linear-gradient(100deg,#69422d 0 6px,#563524 6px 9px)"],
  ["Parlak eloksal", "linear-gradient(135deg,#f2f6f8,#a9b4ba 55%,#e6ecef)"],
];


// AYEN SAYFASI METİNLERİ (Türkçe / English / Deutsch)
const tr = {
  metaBaslik: "Ayen Radyatör: Alüminyum Modeller, Ölçüler, Dilim Watt",
  metaAciklama:
    "Ayen alüminyum radyatör: 9 panel radyatör, 14 havlupan, 56 renk. Model ölçüleri, dilim başına watt ve oda için kaç dilim gerektiği tablosu. Satış, montaj, teklif.",
  anahtar: [
    "Ayen radyatör",
    "Ayen alüminyum radyatör",
    "Ayen havlupan",
    "alüminyum radyatör",
    "alüminyum havlupan",
    "dekoratif radyatör",
    "renkli radyatör",
    "Ayen radyatör dilim watt",
    "kaç dilim radyatör gerekir",
  ],
  ogBaslik: "Ayen Alüminyum Radyatör | İklim Ofisi",
  ogAciklama: "Panel radyatör ve havlupan modelleri, 56 renk seçeneği. Satış, keşif ve montaj.",
  ogAlt: "Ayen alüminyum radyatör ve havlupan",
  oneCikanlar: [
    ["%98 alüminyum", "AlMgSi0,5 alaşımı, ekstrüzyonla tek parça profil"],
    ["5 yıl garanti", "Ürün ve hizmet garantisi"],
    ["95 °C · 6 bar", "Maksimum çalışma sıcaklığı ve basıncı (havlupanda 7 bar)"],
    ["EN 442 · TSE", "Avrupa radyatör normu ve TSE belgesi"],
    ["56 renk", "52 RAL rengi, gold, parlak eloksal ve ahşap desenleri"],
    ["Yerli üretim", "İstanbul'da üretilen Ayen markası"],
  ] as [string, string][],
  avantaj: [
    ["Hızlı ısınır, az su ister", "Alüminyumun yüksek ısı iletimi sayesinde oda kısa sürede ısınır; dilim başına su hacmi düşüktür."],
    ["Kaynaksız, contasız gövde", "Su kanalları özel burç ile sıkı geçme yöntemiyle birleştirilir; 2,10 mm et kalınlığı."],
    ["Tortu tutmayan kanallar", "Pürüzsüz su kanallarında tortu birikmez; verim zamanla düşmez, korozyona dayanıklıdır."],
    ["Termostatik vana ile tasarruf", "Termostat kontrollü tesisatta odaya göre ısı ayarı ile enerji tasarrufu."],
    ["Her bağlantıya uygun", "Yandan, alttan ve çapraz bağlantı; havlupanlarda üstten, ortadan ve alttan giriş."],
    ["Elektrostatik toz boya", "Dayanıklı yüzey; istenirse elektrikli ısıtıcı kiti ile kullanılabilen havlupanlar."],
  ] as [string, string][],
  renkAdi: {} as Record<string, string>,
  // Cevaplar yalnız bu sayfadaki Ayen katalog bilgilerine dayanır
  sss: [
    [
      "Ayen radyatör nasıl bir radyatördür?",
      "Ayen, İstanbul'da üretilen yerli bir alüminyum radyatör ve havlupan markasıdır. Radyatörler %98 alüminyum (AlMgSi0,5) alaşımdan ekstrüzyonla tek parça profil olarak üretilir; EN 442 normuna uygundur ve TSE belgelidir. Ürünler 5 yıl garantilidir.",
    ],
    [
      "Ayen radyatör modelleri nelerdir?",
      "Panel radyatörde 9 seri vardır: Class, Orkide, Lale, Alya, Electra, Anka, Heka, Açelya ve Akasya. Havlupanda 14 model bulunur: Stil, Rigel, Elit, Capella, Luna, Vega, Venüs, Spica ve Star ile 2027'de gelen dekoratif Castor, Zambak, Leylak, Begonvil ve Yasemin.",
    ],
    [
      "Ayen radyatörün bir dilimi kaç watt ısı verir?",
      "600 mm yükseklikte, Δt 60 koşulunda (90/70 °C su, 20 °C oda) dilim başına ısıl güç modele göre 98 W ile 163 W arasındadır. Örneğin Class ve Açelya 151 W, Orkide 137 W, Alya ve Electra 163 W, Lale 100 W, Anka ve Heka 98 W verir.",
    ],
    [
      "Bir oda için kaç dilim radyatör gerekir?",
      "Odanın ısı kaybı, seçilen modelin dilim gücüne bölünerek bulunur. Örneğin 1.500 W ısı kaybı olan bir oda için dilim başına 151 W veren bir model seçilirse yaklaşık 10 dilim gerekir. Kesin sayı için oda oda ısı kaybı hesabı yapıyoruz.",
    ],
    [
      "Ayen radyatör kombi ve yoğuşmalı kazanla kullanılır mı?",
      "Evet; kombi, yoğuşmalı kazan veya ısı pompası ile kullanılabilir. Yoğuşmalı kazan ve ısı pompası gibi düşük su sıcaklığında çalışan sistemlerde radyatörün verdiği ısı azaldığı için dilim sayısı bu sıcaklığa göre hesaplanmalıdır.",
    ],
    [
      "Hangi renk seçenekleri var?",
      "52 RAL rengi ile gold, parlak eloksal ve açık/koyu ahşap desenleri dahil 56 renk seçeneği vardır. Renkler elektrostatik toz boya ile uygulanır.",
    ],
    [
      "Ayen havlupan elektrikle çalışır mı?",
      "Havlupanlar kalorifer tesisatına bağlanır; istenirse elektrikli ısıtıcı kiti ile de kullanılabilir. Havlupanlarda üstten, ortadan ve alttan bağlantı seçenekleri vardır.",
    ],
    [
      "Ayen radyatör fiyatları neye göre değişir?",
      "Fiyat; seçilen model, radyatör yüksekliği, dilim sayısı ve renk/desen seçimine göre değişir. Oda ölçülerini ve istediğiniz modeli bildirirseniz dilim hesabını yapıp radyatör ve montaj için net teklif hazırlıyoruz.",
    ],
  ] as Sss[],
  ld: {
    anaSayfa: "Ana Sayfa",
    urunler: "Ürünler",
    sayfa: "Ayen Alüminyum Radyatör",
    panelGrup: "Ayen Alüminyum Panel Radyatörler",
    panelKategori: "Alüminyum radyatör",
    panelAd: (ad: string) => `Ayen ${ad} alüminyum radyatör`,
    dilimGenisligi: "Dilim genişliği",
    kalinlik: "Radyatör kalınlığı",
    yukseklik: "Yükseklik",
    isilGuc: "Isıl güç (600 mm, dilim başına, Δt 60)",
    havlupanGrup: "Ayen Alüminyum Havlupanlar",
    havlupanKategori: "Alüminyum havlupan",
    havlupanAd: (ad: string) => `Ayen ${ad} alüminyum havlupan`,
  },
  sayfaYolu: "Sayfa yolu",
  rozet: "AYEN · ALÜMİNYUM RADYATÖR",
  h1: "Ayen Alüminyum Radyatör",
  altBaslik: "Panel radyatör ve havlupan modelleri, 56 renk seçeneği.",
  giris:
    "Hızlı ısınan, hafif ve uzun ömürlü alüminyum radyatörler. Konut, ofis, otel ve villalar için 9 panel radyatör ve 14 havlupan modeli; 300 mm'den 1900 mm'ye kadar yükseklik. Isı kaybı hesabına göre dilim sayısını belirliyor, radyatörü tesisatıyla birlikte satıyor ve monte ediyoruz.",
  hizli: ["Panel Radyatörler", "Havlupanlar", "Renkler"],
  teklifDugme: "Fiyat Teklifi İsteyin →",
  katalogDugme: "Ayen 2027 Kataloğu (PDF)",
  heroAlt: "Ahşap desenli Ayen Class alüminyum radyatör",
  prEtiket: "PANEL RADYATÖRLER",
  prBaslik: "9 dilimli alüminyum radyatör serisi",
  prMetin:
    "Radyatör boyu dilim sayısıyla belirlenir; yükseklik 100 mm adımlarla seçilir. Isıl güçler 600 mm yükseklikte, dilim başına verilmiştir (Δt 60, 90/70/20 °C).",
  dilimGenisligi: "Dilim genişliği",
  kalinlik: "Kalınlık",
  yukseklik: "Yükseklik",
  isilGuc: "Isıl güç (600'lük)",
  wDilim: "W / dilim",
  dtBaslik: "Kaç dilim gerekir? Hızlı tablo",
  dtMetin:
    "Odanın ısı kaybına göre 600 mm yükseklikteki Ayen modelleri için yaklaşık dilim sayısı (Δt 60, 90/70/20 °C). Dilim sayısı = ısı kaybı ÷ dilim başına watt, yukarı yuvarlanır.",
  dtOda: "Odanın ısı kaybı",
  dtNot:
    "Yoğuşmalı kazan veya ısı pompası gibi düşük su sıcaklığında çalışan sistemlerde dilim başına güç azalır, daha fazla dilim gerekir. Kesin sayı için oda oda ısı kaybı hesabı yapıyoruz.",
  hvEtiket: "HAVLUPANLAR",
  hvBaslik: "Alüminyum havlupan modelleri",
  hvMetin:
    "Banyolar için 14 farklı tasarım: 9 klasik model ve 2027'de gelen 5 dekoratif model. Klasik modeller üstten, ortadan veya alttan bağlanabilir; havlupanlar yaz aylarında elektrikli ısıtıcı kiti ile de kullanılabilir.",
  yukseklikMm: (y: string) => `Yükseklik ${y} mm`,
  dekoratif: "Dekoratif model · ölçü için sorun",
  naEtiket: "NEDEN ALÜMİNYUM RADYATÖR",
  naBaslik: "Hafif, hızlı ve uzun ömürlü",
  rkEtiket: "RENK SEÇENEKLERİ",
  rkBaslik: "Dekorasyonunuza uygun 56 renk",
  rkMetin: "Renkler ekranda yaklaşık görünür; kesin renk için numune kartelasını gösteriyoruz.",
  sssBaslik: "Ayen radyatör hakkında merak edilenler",
  ilgili: [
    { href: "/blog/aluminyum-radyator-mu-celik-panel-radyator-mu", ad: "Alüminyum Radyatör mü, Çelik Panel Radyatör mü?" },
    { href: "/blog/buderus-ile-merkezi-ve-bireysel-isitma", ad: "Kaskad Kazan Nedir?" },
  ],
  ctaEtiket: "SATIŞ · KEŞİF · MONTAJ",
  ctaBaslik: "Doğru dilim sayısını birlikte belirleyelim",
  ctaMaddeler: [
    "• Oda oda ısı kaybı hesabı ve radyatör boyu seçimi",
    "• Eski radyatörlerin sökülüp yenisiyle değiştirilmesi",
    "• Termostatik vana, boru muhafazası ve havlupan elektrik kiti",
    "• Kombi, yoğuşmalı kazan veya ısı pompası ile uyumlu tesisat",
  ],
  hesapA: "Isı kaybınızı kabaca görmek için",
  hesapLink: "kapasite hesaplama",
  hesapB: "aracımızı kullanabilirsiniz. Alüminyum ve çelik panel radyatör farklarını",
  yaziLink: "bu yazımızda",
  yaziB: "anlattık.",
  kutuBaslik: "Ayen radyatör fiyat teklifi alın.",
  kutuMetin: "Oda ölçülerini, istediğiniz model ve rengi paylaşın; radyatör ve montaj teklifini hazırlayalım.",
  kutuDugme: "Teklif İsteyin →",
};

type Metin = typeof tr;

const en: Metin = {
  metaBaslik: "Ayen Aluminium Radiator and Towel Radiator Models | İklim Ofisi",
  metaAciklama:
    "Ayen aluminium radiators: 9 panel radiator and 14 towel radiator models, 56 colours. Dimensions, watts per section and a table of how many sections a room needs.",
  anahtar: [
    "Ayen radiator",
    "Ayen aluminium radiator",
    "Ayen towel radiator",
    "aluminium radiator",
    "aluminium towel radiator",
    "decorative radiator",
    "coloured radiator",
    "radiator sections calculation",
  ],
  ogBaslik: "Ayen Aluminium Radiators | İklim Ofisi",
  ogAciklama: "Panel radiator and towel radiator models, 56 colour options. Supply, site survey and installation.",
  ogAlt: "Ayen aluminium radiators and towel radiators",
  oneCikanlar: [
    ["98% aluminium", "AlMgSi0.5 alloy, single-piece extruded profile"],
    ["5-year warranty", "Product and service warranty"],
    ["95 °C · 6 bar", "Maximum operating temperature and pressure (7 bar for towel radiators)"],
    ["EN 442 · TSE", "European radiator standard and TSE certificate"],
    ["56 colours", "52 RAL colours, gold, polished anodised and wood finishes"],
    ["Made in Türkiye", "Ayen brand manufactured in Istanbul"],
  ],
  avantaj: [
    ["Heats up fast, needs little water", "Thanks to aluminium's high thermal conductivity, the room warms up quickly; water content per section is low."],
    ["Weld-free, gasket-free body", "Water channels are joined with special bushes by press-fitting; 2.10 mm wall thickness."],
    ["Deposit-free channels", "No deposits build up in the smooth water channels; efficiency does not drop over time and it is corrosion-resistant."],
    ["Savings with thermostatic valves", "Energy savings through room-by-room heat control in thermostatically controlled systems."],
    ["Suitable for every connection", "Side, bottom and diagonal connection; top, middle and bottom inlets on towel radiators."],
    ["Electrostatic powder coating", "Durable surface; towel radiators can also be used with an electric heater kit if desired."],
  ],
  renkAdi: { "Süt beyaz": "Milk white", "Kırık beyaz": "Off-white", Antrasit: "Anthracite", Siyah: "Black", Krom: "Chrome", Gold: "Gold", "Açık ahşap": "Light wood", "Koyu ahşap": "Dark wood", "Parlak eloksal": "Polished anodised" },
  sss: [
    [
      "What kind of radiator is Ayen?",
      "Ayen is a Turkish aluminium radiator and towel radiator brand manufactured in Istanbul. The radiators are produced as single-piece extruded profiles from 98% aluminium (AlMgSi0.5) alloy; they comply with the EN 442 standard and are TSE certified. Products come with a 5-year warranty.",
    ],
    [
      "Which Ayen radiator models are available?",
      "There are 9 panel radiator series: Class, Orkide, Lale, Alya, Electra, Anka, Heka, Açelya and Akasya. There are 14 towel radiator models: Stil, Rigel, Elit, Capella, Luna, Vega, Venüs, Spica and Star, plus the decorative Castor, Zambak, Leylak, Begonvil and Yasemin added in 2027.",
    ],
    [
      "How many watts does one section of an Ayen radiator deliver?",
      "At a height of 600 mm and Δt 60 (90/70 °C water, 20 °C room), the heat output per section ranges from 98 W to 163 W depending on the model. For example, Class and Açelya deliver 151 W, Orkide 137 W, Alya and Electra 163 W, Lale 100 W, and Anka and Heka 98 W.",
    ],
    [
      "How many radiator sections does a room need?",
      "The number is found by dividing the room's heat loss by the output per section of the chosen model. For example, a room with 1,500 W heat loss needs about 10 sections of a model delivering 151 W per section. For the exact number, we carry out a room-by-room heat loss calculation.",
    ],
    [
      "Can Ayen radiators be used with combi and condensing boilers?",
      "Yes; they can be used with combi boilers, condensing boilers or heat pumps. In systems running at lower water temperatures, such as condensing boilers and heat pumps, the radiator's heat output decreases, so the number of sections must be calculated for that temperature.",
    ],
    [
      "Which colour options are available?",
      "There are 56 colour options: 52 RAL colours plus gold, polished anodised and light/dark wood finishes. Colours are applied with electrostatic powder coating.",
    ],
    [
      "Do Ayen towel radiators work electrically?",
      "The towel radiators are connected to the central heating system; if desired, they can also be used with an electric heater kit. Top, middle and bottom connection options are available.",
    ],
    [
      "What does the price of Ayen radiators depend on?",
      "The price depends on the model, radiator height, number of sections and choice of colour or finish. Share the room dimensions and the model you want, and we will calculate the sections and prepare a firm quote for supply and installation.",
    ],
  ],
  ld: {
    anaSayfa: "Home",
    urunler: "Products",
    sayfa: "Ayen Aluminium Radiators",
    panelGrup: "Ayen Aluminium Panel Radiators",
    panelKategori: "Aluminium radiator",
    panelAd: (ad: string) => `Ayen ${ad} aluminium radiator`,
    dilimGenisligi: "Section width",
    kalinlik: "Radiator depth",
    yukseklik: "Height",
    isilGuc: "Heat output (600 mm, per section, Δt 60)",
    havlupanGrup: "Ayen Aluminium Towel Radiators",
    havlupanKategori: "Aluminium towel radiator",
    havlupanAd: (ad: string) => `Ayen ${ad} aluminium towel radiator`,
  },
  sayfaYolu: "Breadcrumb",
  rozet: "AYEN · ALUMINIUM RADIATORS",
  h1: "Ayen Aluminium Radiators",
  altBaslik: "Panel radiator and towel radiator models, 56 colour options.",
  giris:
    "Fast-heating, lightweight and durable aluminium radiators. 9 panel radiator series and 14 towel radiator models for homes, offices, hotels and villas, in heights from 300 mm to 1900 mm. We determine the number of sections based on the heat loss calculation, and supply and install the radiators together with the piping.",
  hizli: ["Panel Radiators", "Towel Radiators", "Colours"],
  teklifDugme: "Request a Price Quote →",
  katalogDugme: "Ayen 2027 Catalogue (PDF)",
  heroAlt: "Wood-pattern Ayen Class aluminium radiator",
  prEtiket: "PANEL RADIATORS",
  prBaslik: "9 sectional aluminium radiator series",
  prMetin:
    "The radiator length is determined by the number of sections; the height is selected in 100 mm steps. Heat outputs are given per section at a height of 600 mm (Δt 60, 90/70/20 °C).",
  dilimGenisligi: "Section width",
  kalinlik: "Depth",
  yukseklik: "Height",
  isilGuc: "Heat output (600 mm)",
  wDilim: "W / section",
  dtBaslik: "How many sections do you need? Quick table",
  dtMetin:
    "Approximate number of sections for 600 mm high Ayen models by room heat loss (Δt 60, 90/70/20 °C). Sections = heat loss ÷ watts per section, rounded up.",
  dtOda: "Room heat loss",
  dtNot:
    "In systems with lower water temperatures, such as condensing boilers or heat pumps, the output per section drops and more sections are needed. We calculate the exact number room by room.",
  hvEtiket: "TOWEL RADIATORS",
  hvBaslik: "Aluminium towel radiator models",
  hvMetin:
    "14 designs for bathrooms: 9 classic models and 5 decorative models added in 2027. Classic models can be connected at the top, middle or bottom; towel radiators can also be used with an electric heater kit in the summer months.",
  yukseklikMm: (y: string) => `Height ${y} mm`,
  dekoratif: "Decorative model · ask for sizes",
  naEtiket: "WHY ALUMINIUM RADIATORS",
  naBaslik: "Lightweight, fast and durable",
  rkEtiket: "COLOUR OPTIONS",
  rkBaslik: "56 colours to suit your interior",
  rkMetin: "Colours shown on screen are approximate; we show you the sample colour chart for the exact shade.",
  sssBaslik: "Common questions about Ayen radiators",
  ilgili: [
    { href: "/blog/aluminyum-radyator-mu-celik-panel-radyator-mu", ad: "Aluminium or Steel Panel Radiator?" },
    { href: "/blog/buderus-ile-merkezi-ve-bireysel-isitma", ad: "What Is a Cascade Boiler?" },
  ],
  ctaEtiket: "SUPPLY · SITE SURVEY · INSTALLATION",
  ctaBaslik: "Let's determine the right number of sections together",
  ctaMaddeler: [
    "• Room-by-room heat loss calculation and radiator length selection",
    "• Removal of old radiators and replacement with new ones",
    "• Thermostatic valves, pipe covers and electric kits for towel radiators",
    "• Piping compatible with combi boilers, condensing boilers or heat pumps",
  ],
  hesapA: "To get a rough idea of your heat loss, you can use our",
  hesapLink: "capacity calculator",
  hesapB: "tool. We explain the differences between aluminium and steel panel radiators",
  yaziLink: "in this article",
  yaziB: ".",
  kutuBaslik: "Get a price quote for Ayen radiators.",
  kutuMetin: "Share the room dimensions and your preferred model and colour; we will prepare the radiator and installation quote.",
  kutuDugme: "Request a Quote →",
};

const de: Metin = {
  metaBaslik: "Ayen Aluminiumheizkörper und Badheizkörper | İklim Ofisi",
  metaAciklama:
    "Ayen Aluminiumheizkörper: 9 Paneelheizkörper- und 14 Badheizkörper-Modelle, 56 Farben. Maße, Watt pro Glied und Tabelle, wie viele Glieder ein Raum braucht.",
  anahtar: [
    "Ayen Heizkörper",
    "Ayen Aluminiumheizkörper",
    "Ayen Badheizkörper",
    "Aluminiumheizkörper",
    "Aluminium-Badheizkörper",
    "Designheizkörper",
    "farbige Heizkörper",
    "Gliederzahl Heizkörper berechnen",
  ],
  ogBaslik: "Ayen Aluminiumheizkörper | İklim Ofisi",
  ogAciklama: "Paneel- und Badheizkörper-Modelle, 56 Farben. Lieferung, Besichtigung und Montage.",
  ogAlt: "Ayen Aluminiumheizkörper und Badheizkörper",
  oneCikanlar: [
    ["98 % Aluminium", "AlMgSi0,5-Legierung, einteiliges Strangpressprofil"],
    ["5 Jahre Garantie", "Produkt- und Servicegarantie"],
    ["95 °C · 6 bar", "Maximale Betriebstemperatur und -druck (Badheizkörper 7 bar)"],
    ["EN 442 · TSE", "Europäische Heizkörpernorm und TSE-Zertifikat"],
    ["56 Farben", "52 RAL-Farben, Gold, Glanzeloxal und Holzdekore"],
    ["Made in Türkiye", "Marke Ayen, in Istanbul gefertigt"],
  ],
  avantaj: [
    ["Schnell warm, wenig Wasser", "Dank der hohen Wärmeleitfähigkeit von Aluminium wird der Raum schnell warm; der Wasserinhalt pro Glied ist gering."],
    ["Schweißnaht- und dichtungsfrei", "Die Wasserkanäle werden mit speziellen Buchsen im Pressverfahren verbunden; 2,10 mm Wandstärke."],
    ["Ablagerungsfreie Kanäle", "In den glatten Wasserkanälen setzen sich keine Ablagerungen ab; die Leistung sinkt nicht und die Korrosionsbeständigkeit ist hoch."],
    ["Sparen mit Thermostatventil", "Energieeinsparung durch raumweise Temperaturregelung in thermostatgeregelten Anlagen."],
    ["Für jeden Anschluss geeignet", "Seitlicher, unterer und diagonaler Anschluss; bei Badheizkörpern Anschluss oben, mittig und unten."],
    ["Elektrostatische Pulverbeschichtung", "Robuste Oberfläche; Badheizkörper auf Wunsch auch mit Elektroheizstab nutzbar."],
  ],
  renkAdi: { "Süt beyaz": "Milchweiß", "Kırık beyaz": "Altweiß", Antrasit: "Anthrazit", Siyah: "Schwarz", Krom: "Chrom", Gold: "Gold", "Açık ahşap": "Helles Holz", "Koyu ahşap": "Dunkles Holz", "Parlak eloksal": "Glanzeloxal" },
  sss: [
    [
      "Was für ein Heizkörper ist Ayen?",
      "Ayen ist eine türkische Marke für Aluminiumheizkörper und Badheizkörper aus Istanbul. Die Heizkörper werden als einteilige Strangpressprofile aus 98 % Aluminium (AlMgSi0,5) gefertigt; sie entsprechen der Norm EN 442 und sind TSE-zertifiziert. Die Produkte haben 5 Jahre Garantie.",
    ],
    [
      "Welche Ayen-Modelle gibt es?",
      "Bei den Paneelheizkörpern gibt es 9 Serien: Class, Orkide, Lale, Alya, Electra, Anka, Heka, Açelya und Akasya. Bei den Badheizkörpern gibt es 14 Modelle: Stil, Rigel, Elit, Capella, Luna, Vega, Venüs, Spica und Star sowie die 2027 hinzugekommenen Designmodelle Castor, Zambak, Leylak, Begonvil und Yasemin.",
    ],
    [
      "Wie viel Watt liefert ein Glied eines Ayen-Heizkörpers?",
      "Bei 600 mm Bauhöhe und Δt 60 (90/70 °C Wasser, 20 °C Raum) liegt die Wärmeleistung pro Glied je nach Modell zwischen 98 W und 163 W. Beispielsweise liefern Class und Açelya 151 W, Orkide 137 W, Alya und Electra 163 W, Lale 100 W sowie Anka und Heka 98 W.",
    ],
    [
      "Wie viele Heizkörperglieder braucht ein Raum?",
      "Die Gliederzahl ergibt sich aus der Heizlast des Raumes geteilt durch die Leistung pro Glied des gewählten Modells. Ein Raum mit 1.500 W Heizlast benötigt bei einem Modell mit 151 W pro Glied rund 10 Glieder. Für die genaue Zahl führen wir eine raumweise Heizlastberechnung durch.",
    ],
    [
      "Lassen sich Ayen-Heizkörper mit Kombi- und Brennwertkesseln betreiben?",
      "Ja; sie können mit Kombithermen, Brennwertkesseln oder Wärmepumpen betrieben werden. Bei Systemen mit niedrigerer Wassertemperatur wie Brennwertkessel und Wärmepumpe sinkt die Wärmeabgabe des Heizkörpers, daher muss die Gliederzahl für diese Temperatur berechnet werden.",
    ],
    [
      "Welche Farben gibt es?",
      "Es gibt 56 Farben: 52 RAL-Farben sowie Gold, Glanzeloxal und helle und dunkle Holzdekore. Die Farben werden als elektrostatische Pulverbeschichtung aufgetragen.",
    ],
    [
      "Funktionieren Ayen-Badheizkörper auch elektrisch?",
      "Die Badheizkörper werden an die Zentralheizung angeschlossen; auf Wunsch können sie auch mit einem Elektroheizstab betrieben werden. Es gibt Anschlussmöglichkeiten oben, mittig und unten.",
    ],
    [
      "Wovon hängt der Preis von Ayen-Heizkörpern ab?",
      "Der Preis hängt von Modell, Bauhöhe, Gliederzahl sowie Farb- bzw. Dekorwahl ab. Teilen Sie uns die Raummaße und das gewünschte Modell mit; wir berechnen die Gliederzahl und erstellen ein verbindliches Angebot für Lieferung und Montage.",
    ],
  ],
  ld: {
    anaSayfa: "Startseite",
    urunler: "Produkte",
    sayfa: "Ayen Aluminiumheizkörper",
    panelGrup: "Ayen Aluminium-Paneelheizkörper",
    panelKategori: "Aluminiumheizkörper",
    panelAd: (ad: string) => `Ayen ${ad} Aluminiumheizkörper`,
    dilimGenisligi: "Gliederbreite",
    kalinlik: "Bautiefe",
    yukseklik: "Bauhöhe",
    isilGuc: "Wärmeleistung (600 mm, pro Glied, Δt 60)",
    havlupanGrup: "Ayen Aluminium-Badheizkörper",
    havlupanKategori: "Aluminium-Badheizkörper",
    havlupanAd: (ad: string) => `Ayen ${ad} Aluminium-Badheizkörper`,
  },
  sayfaYolu: "Brotkrümelnavigation",
  rozet: "AYEN · ALUMINIUMHEIZKÖRPER",
  h1: "Ayen Aluminiumheizkörper",
  altBaslik: "Paneel- und Badheizkörper-Modelle, 56 Farben.",
  giris:
    "Schnell aufheizende, leichte und langlebige Aluminiumheizkörper. 9 Paneelheizkörper-Serien und 14 Badheizkörper-Modelle für Wohnungen, Büros, Hotels und Villen, mit Bauhöhen von 300 mm bis 1900 mm. Wir ermitteln die Gliederzahl anhand der Heizlastberechnung und liefern und montieren die Heizkörper zusammen mit der Installation.",
  hizli: ["Paneelheizkörper", "Badheizkörper", "Farben"],
  teklifDugme: "Preisangebot anfordern →",
  katalogDugme: "Ayen Katalog 2027 (PDF, Türkisch/Englisch)",
  heroAlt: "Ayen Class Aluminiumheizkörper in Holzoptik",
  prEtiket: "PANEELHEIZKÖRPER",
  prBaslik: "9 Aluminium-Gliederheizkörper-Serien",
  prMetin:
    "Die Heizkörperlänge ergibt sich aus der Gliederzahl; die Bauhöhe wird in 100-mm-Schritten gewählt. Die Wärmeleistungen gelten pro Glied bei 600 mm Bauhöhe (Δt 60, 90/70/20 °C).",
  dilimGenisligi: "Gliederbreite",
  kalinlik: "Bautiefe",
  yukseklik: "Bauhöhe",
  isilGuc: "Wärmeleistung (600 mm)",
  wDilim: "W / Glied",
  dtBaslik: "Wie viele Glieder werden benötigt? Kurztabelle",
  dtMetin:
    "Ungefähre Gliederzahl für 600 mm hohe Ayen-Modelle nach Heizlast des Raumes (Δt 60, 90/70/20 °C). Gliederzahl = Heizlast ÷ Watt pro Glied, aufgerundet.",
  dtOda: "Heizlast des Raumes",
  dtNot:
    "Bei Anlagen mit niedrigeren Wassertemperaturen, etwa mit Brennwertkessel oder Wärmepumpe, sinkt die Leistung pro Glied und es werden mehr Glieder benötigt. Die genaue Zahl berechnen wir raumweise.",
  hvEtiket: "BADHEIZKÖRPER",
  hvBaslik: "Aluminium-Badheizkörper-Modelle",
  hvMetin:
    "14 Designs für Badezimmer: 9 klassische Modelle und 5 Designmodelle aus 2027. Klassische Modelle lassen sich oben, mittig oder unten anschließen; Badheizkörper sind in den Sommermonaten auch mit einem Elektroheizstab nutzbar.",
  yukseklikMm: (y: string) => `Bauhöhe ${y} mm`,
  dekoratif: "Designmodell · Maße auf Anfrage",
  naEtiket: "WARUM ALUMINIUMHEIZKÖRPER",
  naBaslik: "Leicht, schnell und langlebig",
  rkEtiket: "FARBAUSWAHL",
  rkBaslik: "56 Farben passend zu Ihrer Einrichtung",
  rkMetin: "Die Farben werden am Bildschirm nur annähernd dargestellt; für den genauen Farbton zeigen wir Ihnen die Musterkarte.",
  sssBaslik: "Häufige Fragen zu Ayen-Heizkörpern",
  ilgili: [
    { href: "/blog/aluminyum-radyator-mu-celik-panel-radyator-mu", ad: "Aluminium- oder Stahl-Flachheizkörper?" },
    { href: "/blog/buderus-ile-merkezi-ve-bireysel-isitma", ad: "Was ist ein Kaskadenkessel?" },
  ],
  ctaEtiket: "LIEFERUNG · BESICHTIGUNG · MONTAGE",
  ctaBaslik: "Lassen Sie uns gemeinsam die richtige Gliederzahl bestimmen",
  ctaMaddeler: [
    "• Raumweise Heizlastberechnung und Wahl der Heizkörperlänge",
    "• Demontage alter Heizkörper und Austausch gegen neue",
    "• Thermostatventile, Rohrabdeckungen und Elektro-Sets für Badheizkörper",
    "• Installation passend zu Kombitherme, Brennwertkessel oder Wärmepumpe",
  ],
  hesapA: "Für eine grobe Einschätzung Ihrer Heizlast können Sie unseren",
  hesapLink: "Leistungsrechner",
  hesapB: "nutzen. Die Unterschiede zwischen Aluminium- und Stahl-Flachheizkörpern erklären wir",
  yaziLink: "in diesem Artikel",
  yaziB: ".",
  kutuBaslik: "Preisangebot für Ayen-Heizkörper erhalten.",
  kutuMetin: "Teilen Sie uns Raummaße, gewünschtes Modell und Farbe mit – wir erstellen das Angebot für Heizkörper und Montage.",
  kutuDugme: "Angebot anfordern →",
};

const METIN: Record<Dil, Metin> = { tr, en, de };

export function generateMetadata(): Metadata {
  const dil = dilAl();
  const t = METIN[dil];
  return {
    // Google'da kısalmadan görünsün diye kısa başlık (site adı eklenmeden)
    title: { absolute: t.metaBaslik },
    description: t.metaAciklama,
    keywords: t.anahtar,
    alternates: dilAlternatifleri(dil, "/ayen"),
    openGraph: {
      title: t.ogBaslik,
      description: t.ogAciklama,
      url: `${SITE}${yol(dil, "/ayen")}`,
      images: [{ url: "/og/ayen.jpg", width: 1200, height: 630, alt: t.ogAlt }],
    },
  };
}

export default function AyenPage() {
  const dil = dilAl();
  const t = METIN[dil];
  const y = (h: string) => yol(dil, h);
  const SAYFA = `${SITE}${y("/ayen")}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased selection:bg-teal-700 selection:text-white">
      <Header />
      <JsonLd
        veri={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: t.ld.anaSayfa, item: dil === "tr" ? SITE : `${SITE}${y("/")}` },
                { "@type": "ListItem", position: 2, name: t.ld.urunler, item: `${SITE}${y("/urunler")}` },
                { "@type": "ListItem", position: 3, name: t.ld.sayfa, item: SAYFA },
              ],
            },
            {
              "@type": "ProductGroup",
              "@id": `${SAYFA}#panel`,
              name: t.ld.panelGrup,
              brand: { "@type": "Brand", name: "Ayen" },
              category: t.ld.panelKategori,
              url: SAYFA,
              image: `${SITE}/ayen/ayen-class.jpg`,
              hasVariant: PANEL.map(([ad, g, dilim, kal, yuk, w]) => ({
                "@type": "Product",
                name: t.ld.panelAd(ad),
                brand: { "@type": "Brand", name: "Ayen" },
                image: `${SITE}/ayen/ayen-${g}.jpg`,
                additionalProperty: [
                  { "@type": "PropertyValue", name: t.ld.dilimGenisligi, value: dilim, unitText: "mm" },
                  { "@type": "PropertyValue", name: t.ld.kalinlik, value: kal, unitText: "mm" },
                  { "@type": "PropertyValue", name: t.ld.yukseklik, value: yuk, unitText: "mm" },
                  { "@type": "PropertyValue", name: t.ld.isilGuc, value: w, unitText: "W" },
                ],
              })),
            },
            {
              "@type": "ProductGroup",
              "@id": `${SAYFA}#havlupan`,
              name: t.ld.havlupanGrup,
              brand: { "@type": "Brand", name: "Ayen" },
              category: t.ld.havlupanKategori,
              url: `${SAYFA}#havlupan`,
              hasVariant: HAVLUPAN.map(([ad, g]) => ({
                "@type": "Product",
                name: t.ld.havlupanAd(ad),
                brand: { "@type": "Brand", name: "Ayen" },
                image: `${SITE}/ayen/ayen-havlupan-${g}.jpg`,
              })),
            },
            sssYapisalVeri(t.sss),
          ],
        }}
      />

      <main>
        {/* 1. HERO */}
        <section className="bg-white border-b border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 py-12 md:py-20 grid lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <nav aria-label={t.sayfaYolu} className="text-xs text-slate-500">
                <Link href={y("/")} className="hover:text-teal-700">{t.ld.anaSayfa}</Link> <span aria-hidden>/</span>{" "}
                <Link href={y("/urunler")} className="hover:text-teal-700">{t.ld.urunler}</Link> <span aria-hidden>/</span>{" "}
                <span className="text-slate-700">{t.ld.sayfa}</span>
              </nav>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold tracking-wider uppercase">
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                {t.rozet}
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">{t.h1}</h1>
              <p className="text-lg font-semibold text-teal-700">{t.altBaslik}</p>
              <p className="text-base text-slate-600 leading-relaxed">
                {t.giris}
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {(["#panel", "#havlupan", "#renkler"] as const).map((h, i) => (
                  <a key={h} href={h} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-center font-bold text-slate-700 hover:border-teal-500/50 hover:text-teal-800 transition-colors">
                    {t.hizli[i]}
                  </a>
                ))}
              </div>
              <div className="pt-2 flex flex-col sm:flex-row gap-4">
                <Link href={y("/iletisim")} className="inline-block px-8 py-4 rounded-lg bg-teal-700 text-white font-semibold text-sm hover:bg-teal-800 shadow-sm transition-all text-center">
                  {t.teklifDugme}
                </Link>
                <a
                  href={KATALOG}
                  target="_blank"
                  rel="noopener noreferrer"
                  download="Ayen-Urun-Katalogu-2027.pdf"
                  className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-lg font-semibold text-sm transition-all text-center bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
                  </svg>
                  {t.katalogDugme}
                </a>
              </div>
            </div>
            <div className="relative w-full aspect-[8/5] rounded-2xl overflow-hidden border border-slate-200 shadow-xl bg-slate-100">
              <Image src="/ayen/ayen-slider.jpg" alt={t.heroAlt} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            </div>
          </div>
        </section>

        {/* 2. ÖNE ÇIKANLAR */}
        <section className="py-14 md:py-16">
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 lg:grid-cols-3 gap-4">
            {t.oneCikanlar.map(([deger, aciklama]) => (
              <div key={deger} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                <p className="text-2xl sm:text-3xl font-bold text-teal-700">{deger}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{aciklama}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. PANEL RADYATÖRLER */}
        <section id="panel" className="scroll-mt-28 py-14 md:py-16 bg-white border-y border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">{t.prEtiket}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.prBaslik}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.prMetin}
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {PANEL.map(([ad, g, dilim, kal, yuk, w]) => (
                <article key={ad} className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="relative aspect-[1241/780] bg-slate-200">
                    <Image src={`/ayen/ayen-${g}.jpg`} alt={t.ld.panelAd(ad)} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-cover" />
                  </div>
                  <div className="p-4 space-y-2">
                    <h3 className="text-lg font-bold text-slate-900">Ayen {ad}</h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                      <dt className="text-slate-500">{t.dilimGenisligi}</dt>
                      <dd className="text-right font-semibold text-slate-800">{dilim} mm</dd>
                      <dt className="text-slate-500">{t.kalinlik}</dt>
                      <dd className="text-right font-semibold text-slate-800">{kal} mm</dd>
                      <dt className="text-slate-500">{t.yukseklik}</dt>
                      <dd className="text-right font-semibold text-slate-800">{yuk} mm</dd>
                      <dt className="text-slate-500">{t.isilGuc}</dt>
                      <dd className="text-right font-semibold text-teal-700">{w} {t.wDilim}</dd>
                    </dl>
                  </div>
                </article>
              ))}
            </div>

            {/* Kaç dilim gerekir: aynı dilim gücündeki modeller tek sütunda */}
            <div id="dilim" className="scroll-mt-28 space-y-3">
              <h3 className="text-xl font-bold text-slate-900">{t.dtBaslik}</h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-3xl">{t.dtMetin}</p>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">{t.dtOda}</th>
                      {DILIM_GRUPLARI.map(([w, adlar]) => (
                        <th key={w} className="text-right px-3 py-2 font-semibold">
                          {w} {t.wDilim}
                          <span className="block text-[11px] font-normal text-slate-500">{adlar.join(", ")}</span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ODA_ISI_KAYBI.map((q) => (
                      <tr key={q} className="border-t border-slate-200">
                        <td className="px-3 py-2 font-semibold text-slate-800">{q.toLocaleString(dil === "en" ? "en-US" : "tr-TR")} W</td>
                        {DILIM_GRUPLARI.map(([w]) => (
                          <td key={w} className="px-3 py-2 text-right text-slate-700">{Math.ceil(q / w)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 max-w-3xl">{t.dtNot}</p>
            </div>
          </div>
        </section>

        {/* 4. HAVLUPANLAR */}
        <section id="havlupan" className="scroll-mt-28 py-14 md:py-16">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">{t.hvEtiket}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.hvBaslik}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.hvMetin}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {HAVLUPAN.map(([ad, g, yuk]) => (
                <figure key={ad} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="relative aspect-[894/1008] bg-slate-200">
                    <Image src={`/ayen/ayen-havlupan-${g}.jpg`} alt={t.ld.havlupanAd(ad)} fill sizes="(min-width: 1024px) 18vw, (min-width: 640px) 30vw, 45vw" className="object-cover" />
                  </div>
                  <figcaption className="p-3">
                    <p className="text-sm font-bold text-slate-900">Ayen {ad}</p>
                    <p className="text-[11px] text-slate-500">{yuk ? t.yukseklikMm(yuk) : t.dekoratif}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* 5. NEDEN ALÜMİNYUM */}
        <section className="py-14 md:py-16 bg-white border-y border-slate-200/80">
          <div className="max-w-7xl mx-auto px-6 space-y-8">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">{t.naEtiket}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.naBaslik}</h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {t.avantaj.map(([baslik, metin]) => (
                <div key={baslik} className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 font-bold text-[11px] mt-0.5">✓</span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{baslik}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{metin}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. RENKLER */}
        <section id="renkler" className="scroll-mt-28 py-14 md:py-16">
          <div className="max-w-7xl mx-auto px-6 space-y-6">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase">{t.rkEtiket}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.rkBaslik}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{t.rkMetin}</p>
            </div>
            <ul className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-3">
              {RENKLER.map(([ad, renk]) => (
                <li key={ad} className="text-center">
                  <span className="block aspect-square rounded-lg border border-slate-300 shadow-sm" style={{ background: renk }} />
                  <span className="block text-[11px] text-slate-600 mt-1.5">{t.renkAdi[ad] ?? ad}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 7. SIK SORULAN SORULAR */}
        <SikSorulanSorular
          baslik={t.sssBaslik}
          sss={t.sss}
          zemin="bg-white border-y border-slate-200/80"
          ilgili={t.ilgili}
          dil={dil}
        />

        {/* 8. CTA */}
        <section className="py-16 md:py-20 bg-slate-950 text-white">
          <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <p className="text-xs font-bold tracking-widest text-teal-400 uppercase">{t.ctaEtiket}</p>
              <h2 className="text-2xl sm:text-3xl font-bold">{t.ctaBaslik}</h2>
              <ul className="space-y-2 text-sm text-slate-300">
                {t.ctaMaddeler.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t.hesapA}{" "}
                <Link href={y("/hesaplama")} className="text-teal-300 underline underline-offset-2">
                  {t.hesapLink}
                </Link>{" "}
                {t.hesapB}{" "}
                <Link href={y("/blog/aluminyum-radyator-mu-celik-panel-radyator-mu")} className="text-teal-300 underline underline-offset-2">
                  {t.yaziLink}
                </Link>
                {t.yaziB === "." ? "" : " "}
                {t.yaziB}
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 sm:p-10 space-y-5">
              <h3 className="text-xl sm:text-2xl font-bold">{t.kutuBaslik}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {t.kutuMetin}
              </p>
              <Link href={y("/iletisim")} className="block py-3.5 bg-teal-600 hover:bg-teal-500 text-white text-center font-bold text-sm rounded-lg transition-colors shadow-md">
                {t.kutuDugme}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
