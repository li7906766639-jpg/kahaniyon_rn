export type Story = {
  id: string;
  rank: number;
  isNew: boolean;
  title: string;
  sub: string;
  genre: string;
  c1: string;
  c2: string;
  glow: string;
  sym: string;
  hero: string;
  price: number;
  images: string[];
  avatar: string;
  openImage: string;
  about: string;
  opening: string;
  persona: string;
  premise: string;
  note: string;
  rules: string;
  gender: string;
  createdAt: number;
  narr?: boolean;
  /// Character ke chehre ki reference photo (scene ki photo me chehra ek jaisa rakhne ke liye)
  faceRef?: string;
  /// Is character ki photo ke khaas rules (creator likhta hai)
  imgRules?: string;
};
