export type Category = {
  id: string;
  name: string;
  icon: string;
};

export type Product = {
  id: string;
  title: string;
  price: number;
  category: string;
  location: string;
  distance: string;
  condition: string;
  brand: string;
  size?: string;
  image: string;
  seller: string;
  rating: number;
  negotiable: boolean;
  description: string;
};

export const categories: Category[] = [
  { id: "futbol", name: "Fútbol", icon: "⚽" },
  { id: "ciclismo", name: "Ciclismo", icon: "🚴" },
  { id: "pesca", name: "Pesca", icon: "🎣" },
  { id: "camping", name: "Camping", icon: "🏕️" },
  { id: "outdoor", name: "Outdoor", icon: "🥾" },
  { id: "nautica", name: "Náutica", icon: "🏄" },
  { id: "ecuestre", name: "Ecuestre", icon: "🐎" },
  { id: "gimnasio", name: "Gimnasio", icon: "🏋️" },
  { id: "tenis", name: "Tenis", icon: "🎾" },
  { id: "baloncesto", name: "Baloncesto", icon: "🏀" },
  { id: "tiro-deportivo", name: "Tiro deportivo", icon: "🎯" },
  { id: "running", name: "Running", icon: "🏃" },
  { id: "calzado", name: "Calzado", icon: "👟" },
  { id: "ropa", name: "Ropa deportiva", icon: "👕" }
];

export const products: Product[] = [
  {
    id: "bike-gw",
    title: "Bicicleta MTB GW",
    price: 1200000,
    category: "Ciclismo",
    location: "Medellín",
    distance: "3 km",
    condition: "Buen estado",
    brand: "GW",
    size: "M",
    image: "https://images.unsplash.com/photo-1576435728678-68d0fbf94e91?auto=format&fit=crop&w=900&q=85",
    seller: "Juan Pérez",
    rating: 4.8,
    negotiable: true,
    description: "Bicicleta en muy buen estado, poco uso y con accesorios incluidos."
  },
  {
    id: "shimano-reel",
    title: "Carrete Shimano",
    price: 350000,
    category: "Pesca",
    location: "Envigado",
    distance: "5 km",
    condition: "Como nuevo",
    brand: "Shimano",
    image: "https://images.unsplash.com/photo-1559825481-12a05cc00344?auto=format&fit=crop&w=900&q=85",
    seller: "Carlos M.",
    rating: 5.0,
    negotiable: true,
    description: "Carrete de pesca en excelente estado."
  },
  {
    id: "camp-tent",
    title: "Carpa Doite",
    price: 280000,
    category: "Camping",
    location: "Medellín",
    distance: "7 km",
    condition: "Buen estado",
    brand: "Doite",
    image: "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=900&q=85",
    seller: "María G.",
    rating: 4.9,
    negotiable: false,
    description: "Carpa de camping para dos personas."
  },
  {
    id: "boots",
    title: "Botas Salomon",
    price: 420000,
    category: "Outdoor",
    location: "Sabaneta",
    distance: "8 km",
    condition: "Buen estado",
    brand: "Salomon",
    size: "42",
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",
    seller: "Andrés R.",
    rating: 4.7,
    negotiable: true,
    description: "Botas outdoor usadas, sin daños estructurales."
  }
];

export const money = (value: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(value);
