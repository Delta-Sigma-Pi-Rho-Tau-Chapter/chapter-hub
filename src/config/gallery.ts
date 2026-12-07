// Photos for the dashboard slideshow and the sign-in screen.
// To add one: put the image in public/gallery/, then add a line below.
// Only use photos the brothers in them are happy to have on the site.
export type GalleryPhoto = { src: string; alt: string; caption: string };

export const galleryPhotos: GalleryPhoto[] = [
  {
    src: "/gallery/brotherhood-1.jpg",
    alt: "Rho Tau brothers in formal wear holding three painted ΔΣΠ paddles in a backyard",
    caption: "Our brotherhood",
  },
];
