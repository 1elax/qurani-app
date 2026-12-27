/* Every source the site is built from, with the credit each one asks for.
   Shown in full on the home page's last section, so nobody has to guess
   where a line of the Quran or a page of commentary came from. */

export type Credit = {
  name: string;
  url: string;
  what: string;
  licence: string;
};

export const CREDITS: Credit[] = [
  {
    name: "Tanzil Project",
    url: "https://tanzil.net/docs/text_license",
    what: "المصحف العثماني برواية حفص، ٦٢٣٦ آية",
    licence: "CC BY 3.0, copied verbatim, notice kept with the text",
  },
  {
    name: "Quran Encyclopedia (QuranEnc)",
    url: "https://quranenc.com/ar/browse/arabic_moyassar",
    what: "التفسير الميسر، آيةً آية",
    licence: "Republished as published: no change, credit, version kept",
  },
  {
    name: "quran-json",
    url: "https://github.com/risan/quran-json",
    what: "ملفّات البيانات التي بُني منها الموقع",
    licence: "CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/)",
  },
  {
    name: "Quranpedia",
    url: "https://quranpedia.net",
    what: "ترقيم صفحات المصحف المدني وأجزائه",
    licence: "Credit with a link when republished",
  },
  {
    name: "MP3Quran",
    url: "https://www.mp3quran.net/ar",
    what: "تلاوات السور كاملةً بأصوات القرّاء",
    licence: "Streamed from their servers, not hosted here",
  },
  {
    name: "EveryAyah",
    url: "https://everyayah.com/",
    what: "تلاوة الآية على حدة، للمراجعة والحفظ",
    licence: "Streamed from their servers, not hosted here",
  },
  {
    name: "Amiri",
    url: "https://github.com/aliftype/amiri",
    what: "الخطّ الذي كُتب به نصّ القرآن",
    licence: "SIL Open Font License 1.1 — /fonts/amiri-license.txt",
  },
  {
    name: "Noto (Arabic)",
    url: "https://github.com/notofonts/arabic",
    what: "خطّ التفسير والعناوين",
    licence: "SIL Open Font License 1.1 — /fonts/noto-license.txt",
  },
];

export const DISCLAIMER =
  "هذا الموقع يُقرأ ولا يُفتي. ما فيه من نصِّ القرآن فهو المصحف كما ورد، وما فيه من تفسير فهو التفسير الميسر لمركز تفسير، ولا يغني عن سؤال أهل العلم.";