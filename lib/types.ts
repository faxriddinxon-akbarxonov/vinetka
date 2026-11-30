export type ThemeId = "oltin" | "tong" | "yulduz" | "shaftoli" | "albom";

/**
 * Illustrated portrait used when a person has no photo yet.
 * Every field is optional — missing ones are derived from the person id.
 */
export interface AvatarLook {
  /** 0 short · 1 side part · 2 long · 3 long + white bows · 4 curly · 5 bun · 6 headscarf */
  hair?: number;
  /** 0 (light) … 4 (deep) */
  skin?: number;
  /** 0 black · 1 dark brown · 2 brown · 3 chestnut */
  hairColor?: number;
  /** 0 tie · 1 bow tie · 2 lace collar */
  outfit?: number;
  glasses?: boolean;
}

export interface Person {
  id: string;
  name: string;
  /** "Sinf rahbari", "Matematika o‘qituvchisi", "Kelajakda shifokor"... */
  role?: string;
  quote?: string;
  photo?: string;
  /** illustrated portrait settings when there is no photo */
  look?: AvatarLook;
}

export interface Memory {
  id: string;
  type: "photo" | "video";
  /** image url, youtube/vimeo url or mp4 url */
  src: string;
  /** optional poster for videos */
  poster?: string;
  title?: string;
  caption?: string;
  date?: string;
  /** visual ratio in the mosaic — portrait works nicely for people, wide for places */
  ratio?: "portrait" | "square" | "wide";
}

export interface TimelineItem {
  id: string;
  year: string;
  title: string;
  text?: string;
  /** optional photo shown on the film-strip card */
  photo?: string;
}

export interface Wish {
  id: string;
  name: string;
  text: string;
  createdAt?: string;
}

export interface Vignette {
  slug: string;
  theme: ThemeId;
  school: string;
  className: string;
  graduationYear: number | string;
  motto?: string;
  coverImage: string;
  /** object-position for the cover, e.g. "center 55%" */
  coverPosition?: string;
  /** small label above the class name, e.g. "Navoiy nomidagi 1-maktab" */
  overline?: string;
  letter?: {
    title?: string;
    text: string;
    signature?: string;
    role?: string;
    photo?: string;
  };
  graduates: Person[];
  teachers: Person[];
  memories: Memory[];
  timeline: TimelineItem[];
  wishes: Wish[];
  audioUrl?: string;
  /** written on the chalkboard, e.g. "25-may" */
  lastBellDate?: string;
  /** reunion countdown ("10 yildan keyin uchrashamiz") */
  reunion?: {
    /** ISO date-time, e.g. "2036-05-25T18:00" */
    date: string;
    title?: string;
    place?: string;
  };
  closing?: {
    title?: string;
    text?: string;
  };
  contact?: {
    phone?: string;
    telegram?: string;
  };
}

export type VignetteDraft = Vignette;
