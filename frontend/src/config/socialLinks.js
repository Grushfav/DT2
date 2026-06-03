/** Public social profiles — override via VITE_SOCIAL_* in frontend/.env */
export const SOCIAL_LINKS = {
  instagram: import.meta.env.VITE_SOCIAL_INSTAGRAM || 'https://www.instagram.com/bt2horizon',
  facebook: import.meta.env.VITE_SOCIAL_FACEBOOK || 'https://www.facebook.com/bt2horizon',
  tiktok: import.meta.env.VITE_SOCIAL_TIKTOK || 'https://www.tiktok.com/@bt2horizon',
}
