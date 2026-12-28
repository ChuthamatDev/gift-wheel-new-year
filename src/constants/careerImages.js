import career1Img from '../../image/career_1.jpg';
import career2Img from '../../image/career_2.jpg';
import hostPhotoImg from '../../image/p-tor.jpg';
import career4Img from '../../image/career_4.jpg';
import career5Img from '../../image/career_5.jpg';
import career19Img from '../../image/career_19.jpg';
import career7Img from '../../image/career_7.jpg';
import career8Img from '../../image/career_8.jpg';
import career9Img from '../../image/career_9.jpg';
import career10Img from '../../image/career_10.jpg';
import career11Img from '../../image/career_11.jpg';
import career12Img from '../../image/career_12.jpg';
import career13Img from '../../image/career_13.jpg';
import career14Img from '../../image/career_14.jpg';
import career20Img from '../../image/career_20.jpg';
import career16Img from '../../image/career_16.jpg';
import career18Img from '../../image/career_18.jpg';
import mOrNewImg from '../../image/m_or_new.jpg';
import liverpoolImg from '../../image/liverpool.png';
import manchesterImg from '../../image/manchester.png';
import career21Img from '../../image/career_21.jpg';

/**
 * Static Vite-bundled image map keyed by career.id.
 * - fit: 'cover' uses object-cover object-top so portraits never crop heads.
 * - fit: 'contain' keeps transparent club crests crisp inside a white frame.
 */
export const CAREER_IMAGES = {
  roti_bang: { src: career1Img, fit: 'cover' },
  bollywood_maharaja: { src: career2Img, fit: 'cover' },
  song_a_kratom: { src: hostPhotoImg, fit: 'cover' },
  dubai_sheikh: { src: career4Img, fit: 'cover' },
  arab_tycoon: { src: career5Img, fit: 'cover' },
  soldier: { src: career19Img, fit: 'cover' },
  somtam_queen: { src: career7Img, fit: 'cover' },
  rich_young_boss: { src: career8Img, fit: 'cover' },
  night_guard: { src: career9Img, fit: 'cover' },
  spirit_medium: { src: career10Img, fit: 'cover' },
  amulet_guru: { src: career11Img, fit: 'cover' },
  nai_hoi: { src: career12Img, fit: 'cover' },
  morlam_star: { src: career13Img, fit: 'cover' },
  leaky_chef: { src: career14Img, fit: 'cover' },
  monk: { src: career20Img, fit: 'cover' },
  truant_student: { src: career16Img, fit: 'cover' },
  prime_minister: { src: career18Img, fit: 'cover' },
  m_or_new: { src: mOrNewImg, fit: 'cover' },
  liverpool_fan: { src: liverpoolImg, fit: 'contain' },
  manutd_fan: { src: manchesterImg, fit: 'contain' },
  rapper: { src: career21Img, fit: 'cover' },
};

export function getCareerImage(careerId) {
  return CAREER_IMAGES[careerId] || null;
}
