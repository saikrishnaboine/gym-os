export type GymBrand = {
  slug: string;
  name: string;
  primaryColor: string;
};

export const gymBrands: GymBrand[] = [
  { slug: "axon-fit", name: "Axon Fit", primaryColor: "#0f766e" },
  {
    slug: "kinetic-iron-lab",
    name: "Kinetic Iron Lab",
    primaryColor: "#6d28d9",
  },
  {
    slug: "valkyrie-athletics",
    name: "Valkyrie Athletics",
    primaryColor: "#be123c",
  },
  { slug: "custom-brand", name: "Custom Brand", primaryColor: "#0f766e" },
];

export function getGymBrand(slug: string): GymBrand {
  if (slug === "apex-performance") return gymBrands[0];
  return gymBrands.find((brand) => brand.slug === slug) ?? gymBrands[0];
}
