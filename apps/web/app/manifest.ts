import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PGPilot — PG Owner Management Studio',
    short_name: 'PGPilot',
    description: 'Manage PG beds, rent, tenants, bookings and operations.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#0B1120',
    theme_color: '#4F46E5',
    icons: [
      { src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' },
    ],
  };
}
