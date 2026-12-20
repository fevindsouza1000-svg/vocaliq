/**
 * Evidence registry. Every scientific claim in the app should point here.
 * Each entry was checked against a bibliographic source (journal page,
 * PubMed, or the author's own archive) when added — see docs/SCIENCE.md.
 * Keep findings phrased as the source supports them; note limitations.
 */

export type EvidenceLevel = "guideline" | "trial" | "studies" | "limited" | "practice";

export const LEVEL_LABEL: Record<EvidenceLevel, { label: string; description: string }> = {
  guideline: { label: "Clinical guideline", description: "Recommendation from a formal clinical practice guideline." },
  trial: { label: "Clinical trial", description: "Supported by at least one randomised controlled trial." },
  studies: { label: "Research-backed", description: "Supported by peer-reviewed studies." },
  limited: { label: "Limited evidence", description: "Small or mixed studies, or findings from conference work; treat as provisional." },
  practice: { label: "Teaching practice", description: "Widely used by voice teachers; little direct research on its effect." },
};

export interface Source {
  id: string;
  cite: string;
  url: string;
  finding: string;
}

export const SOURCES: Record<string, Source> = {
  stachler2018: {
    id: "stachler2018",
    cite: "Stachler RJ, et al. (2018). Clinical Practice Guideline: Hoarseness (Dysphonia) (Update). Otolaryngology–Head and Neck Surgery. PMID 29494321.",
    url: "https://pubmed.ncbi.nlm.nih.gov/29494321/",
    finding: "Laryngoscopy is recommended when hoarseness fails to resolve within four weeks, or at any time if a serious underlying cause is suspected.",
  },
  pfordresherBrown2007: {
    id: "pfordresherBrown2007",
    cite: "Pfordresher PQ, Brown S (2007). Poor-pitch singing in the absence of “tone deafness”. Music Perception.",
    url: "https://www.acsu.buffalo.edu/~pqp/pdfs/Pfordresher&Brown_2007_MP.pdf",
    finding: "Inaccurate singing is mainly a mismapping between perceived pitch and vocal action, not a perception deficit; used a 100-cent (one semitone) criterion.",
  },
  demorestPfordresher2015: {
    id: "demorestPfordresher2015",
    cite: "Demorest SM, Pfordresher PQ (2015). Music Perception (singing accuracy across age groups).",
    url: "https://www.acsu.buffalo.edu/~pqp/pdfs/Demorest&Pfordresher_2015_MP.pdf",
    finding: "Proposes a mean deviation of 50 cents as a criterion for inaccurate singing; most untrained adults exceeded it on some tasks.",
  },
  larrouyMaestri: {
    id: "larrouyMaestri",
    cite: "Larrouy-Maestri P, et al. (2015). Tolerance thresholds for pitch deviations in sung melodies (ESCOM conference; see also Larrouy-Maestri et al., 2013, J Voice 27(2)).",
    url: "https://orbi.uliege.be/handle/2268/186233",
    finding: "Lay listeners tolerate deviations of roughly 20–40 cents before calling a melody out of tune; trained musicians about 10 cents. Largely conference findings.",
  },
  wilson2005: {
    id: "wilson2005",
    cite: "Wilson PH. Does real-time visual feedback improve pitch accuracy in singing? (University of Sydney); and a 2021 study in Psychology of Music, doi:10.1177/03057356211026730.",
    url: "https://ses.library.usyd.edu.au/handle/2123/1526",
    finding: "Real-time visual pitch feedback produced short-term accuracy gains, especially for beginners and short melodies; longer-term results are mixed.",
  },
  prame1994: {
    id: "prame1994",
    cite: "Prame E (1994). Measurements of the vibrato rate of ten singers. Journal of the Acoustical Society of America, 96, 1979–1984 (values as summarised in later peer-reviewed reviews).",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8995401/",
    finding: "Western classical vibrato rates cluster around 5–7 Hz, with an extent of roughly ±1 semitone (reviews give 4–7 Hz across studies).",
  },
  howes2004: {
    id: "howes2004",
    cite: "Howes P, Callaghan J, Davis P, Kenny D, Thorpe W (2004). The relationship between measured vibrato characteristics and perception in Western operatic singing. Journal of Voice, 18(2), 216–230.",
    url: "https://pubmed.ncbi.nlm.nih.gov/15193655/",
    finding: "Listeners' perception of vibrato did not always agree with acoustic measurements — measured vibrato is not the same as heard quality.",
  },
  sundberg1974: {
    id: "sundberg1974",
    cite: "Sundberg J (1974). Articulatory interpretation of the “singing formant”. Journal of the Acoustical Society of America; revisited in Sundberg J (1995), “The singer's formant revisited”, KTH STL-QPSR 36(2–3), 83–96.",
    url: "https://www.speech.kth.se/qpsr/1995/1995_36_2-3_083-096.pdf",
    finding: "Trained classical voices show a spectral energy peak around 2–4 kHz (the singer's formant), linked to vocal-tract configuration; it helps a voice carry over an orchestra.",
  },
  yumoto1982: {
    id: "yumoto1982",
    cite: "Yumoto E, Gould WJ, Baer T (1982). Harmonics-to-noise ratio as an index of the degree of hoarseness. Journal of the Acoustical Society of America, 71(6), 1544–1550.",
    url: "https://doi.org/10.1121/1.387808",
    finding: "Harmonics-to-noise ratio separates normal from hoarse voices and correlates with perceived hoarseness (r ≈ 0.81 in a 1984 follow-up).",
  },
  boersma1993: {
    id: "boersma1993",
    cite: "Boersma P (1993). Accurate short-term analysis of the fundamental frequency and the harmonics-to-noise ratio of a sampled sound. Proceedings of the Institute of Phonetic Sciences, 17, 97–110.",
    url: "https://www.fon.hum.uva.nl/paul/papers/Proceedings_1993.pdf",
    finding: "Periodicity (harmonics-to-noise) can be estimated from the height of the normalised autocorrelation peak — the basis of VocalIQ's harmonicity estimate. Values depend on the method used.",
  },
  hillenbrand1994: {
    id: "hillenbrand1994",
    cite: "Hillenbrand J, Cleveland RA, Erickson RL (1994). Acoustic correlates of breathy vocal quality. Journal of Speech and Hearing Research, 37, 769–778.",
    url: "https://www.fon.hum.uva.nl/praat/manual/Hillenbrand_et_al___1994_.html",
    finding: "Spectral-tilt measures (such as H1–H2) correlated only weakly with perceived breathiness; periodicity measures correlated more strongly.",
  },
  goy2013: {
    id: "goy2013",
    cite: "Goy H, et al. (2013). Normative voice data for younger and older adults. Journal of Voice (as summarised in the Sydney Voice Lab normative reference sheet).",
    url: "https://www.sydney.edu.au/content/dam/corporate/documents/faculty-of-medicine-and-health/research/research-centres/sydney-voice-lab/acoustic-analysis-normative-data-reference-sheet-20250416_v4.0-sydney-voice-lab.pdf.coredownload.pdf",
    finding: "Healthy adults typically sustain a quiet vowel for about 15–20 seconds at maximum.",
  },
  speyer2010: {
    id: "speyer2010",
    cite: "Speyer R, et al. (2010). Maximum phonation time: variability and reliability. Journal of Voice. PMID 19111437.",
    url: "https://pubmed.ncbi.nlm.nih.gov/19111437/",
    finding: "Phonation time is reliable when several trials are averaged; people with voice disorders averaged 6.6 s shorter than controls.",
  },
  titze2006: {
    id: "titze2006",
    cite: "Titze IR (2006). Voice training and therapy with a semi-occluded vocal tract: rationale and scientific underpinnings. Journal of Speech, Language, and Hearing Research, 49(2), 448–459.",
    url: "https://pubs.asha.org/doi/10.1044/1092-4388(2006/035)",
    finding: "Semi-occluding the lips (straws, lip trills, humming) raises supraglottal pressure and improves the match between vocal-fold vibration and the vocal tract.",
  },
  kapsnerSmith2015: {
    id: "kapsnerSmith2015",
    cite: "Kapsner-Smith MR, Hunter EJ, Kirkham K, Cox K, Titze IR (2015). A randomized controlled trial of two semi-occluded vocal tract voice therapy protocols. Journal of Speech, Language, and Hearing Research, 58(3), 535–549.",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC4610291/",
    finding: "Straw phonation and Vocal Function Exercises both improved voice outcomes in people with voice disorders, with similar effects.",
  },
  warmupReview: {
    id: "warmupReview",
    cite: "Vocal warm-up and cool-down: systematic review. Revista CEFAC (open access); see also small acoustic studies of warm-up in singers.",
    url: "https://www.scielo.br/j/rcefac/a/47rW5K8NFbCgJSsYD4hNY4K/?lang=en",
    finding: "Few high-quality studies: singers consistently report benefits (less effort, less fatigue), but measured physiological effects are small and inconsistent.",
  },
  mcleod2005: {
    id: "mcleod2005",
    cite: "McLeod P, Wyvill G (2005). A smarter way to find pitch. Proceedings of the International Computer Music Conference, Barcelona, 138–141.",
    url: "https://www.cs.otago.ac.nz/graphics/Geoff/tartini/papers.html",
    finding: "The McLeod Pitch Method (normalised square difference function) gives accurate, low-latency pitch for musical instruments and voice — VocalIQ's pitch detector.",
  },
  kartynnik2019: {
    id: "kartynnik2019",
    cite: "Kartynnik Y, Ablavatski A, Grishchenko I, Grundmann M (2019). Real-time facial surface geometry from monocular video on mobile GPUs. CVPR Workshop on Computer Vision for AR/VR. arXiv:1907.06724.",
    url: "https://arxiv.org/abs/1907.06724",
    finding: "A 3D face mesh inferred from a single camera in real time, with accuracy comparable to manual annotation — the basis of VocalIQ's mouth and jaw tracking.",
  },
  wilkins2018: {
    id: "wilkins2018",
    cite: "Wilkins J, Seetharaman P, Wahl A, Pardo B (2018). VocalSet: A singing voice dataset. Proceedings of ISMIR 2018. Zenodo, CC BY 4.0.",
    url: "https://zenodo.org/records/1442513",
    finding: "About 10 hours of 20 professional singers performing labelled techniques (straight, breathy, belt, vibrato and more) on five vowels. VocalIQ's tone and vibrato measures are tested against it (see “Tested on real singers”).",
  },
  praat: {
    id: "praat",
    cite: "Boersma P, Weenink D. Praat: doing phonetics by computer (version 6.1). University of Amsterdam.",
    url: "https://www.praat.org",
    finding: "The standard research software for voice and speech analysis. Used as the reference when checking VocalIQ's harmonicity, H1–H2, brightness and vibrato values.",
  },
  alghamdi2018: {
    id: "alghamdi2018",
    cite: "Alghamdi N, Maddock S, Marxer R, Barker J, Brown GJ (2018). A corpus of audio-visual Lombard speech with frontal and profile views. Journal of the Acoustical Society of America 143(6):EL523–EL529. Data: Zenodo, CC BY 4.0.",
    url: "https://zenodo.org/records/3736465",
    finding: "Front-view video of 54 talkers reading the same sentences in quiet and in noise, with phone-level timing. VocalIQ's camera measures are tested against it (see “Tested on real singers”).",
  },
  garnier2018: {
    id: "garnier2018",
    cite: "Garnier M, Ménard L, Alexandre B (2018). Hyper-articulation in Lombard speech: An active communicative strategy to enhance visible speech cues? Journal of the Acoustical Society of America 144(2):1059–1074.",
    url: "https://doi.org/10.1121/1.5051321",
    finding: "Speaking in noise changes lip movements, more so when talkers can be seen — though only some talkers use the visual channel actively. Used as an expected effect when testing VocalIQ's mouth-opening measure.",
  },
  bittner2021: {
    id: "bittner2021",
    cite: "Bittner RM, Pasalo K, Bosch JJ, Meseguer-Brocal G, Rubinstein D (2021). vocadito: A dataset of solo vocals with f0, note, and lyric annotations. Zenodo, CC BY 4.0.",
    url: "https://zenodo.org/records/5578807",
    finding: "40 solo a-cappella recordings by 29 singers in seven languages, with corrected pitch tracks and two independent note annotations. VocalIQ's pitch, note and intonation code is tested against it (see “Tested on real singers”).",
  },
};

export interface Evidence {
  level: EvidenceLevel;
  sources: (keyof typeof SOURCES)[];
  /** What exactly the evidence does and doesn't support. */
  note: string;
}
