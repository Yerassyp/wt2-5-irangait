import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  return res.status(200).render('home', {
    pageTitle: 'Home',
    activeNav: 'home',
  });
});

router.get('/about', (req, res) => {
  return res.status(200).render('about', {
    pageTitle: 'About',
    activeNav: 'about',
  });
});

export default router;