import wishlistRouter from './wishlist';
import community from './community';
import { Router } from 'express';
import { apiLimiter } from '../middleware/rateLimit';
import authRouter from './auth';
import placesRouter from './places';
import citiesRouter from './cities';
import foodsRouter from './foods';
import festivalsRouter from './festivals';
import historyRouter from './history';
import searchRouter from './search';
import aiRouter from './ai';
import translationRouter, { legacyTranslateRouter } from './translation';
import tripsRouter from './trips';
import tripCompanionRouter from './tripCompanion';
import passportRouter from './passport';
import remindersRouter from './reminders';
import videosRouter from './videos';
import listingsRouter from './listings';
import catalogRouter from './catalog';
import weatherRouter from './weather';
import askBharatRouter from './askBharat';
import telemetryRouter from './telemetry';
import trailsRouter from '../trails/router';
import { createEditorialRouter } from '../editorial/router';

const router = Router();

// Apply rate limiting to all routes
router.use(apiLimiter);
router.use(community);

router.use('/wishlist', wishlistRouter);
router.use('/catalog', catalogRouter);
router.use('/editorial', createEditorialRouter());
router.use('/weather', weatherRouter);
router.use('/ask-bharat', askBharatRouter);
router.use('/auth', authRouter);
router.use('/places', placesRouter);
router.use('/cities', citiesRouter);
router.use('/foods', foodsRouter);
router.use('/festivals', festivalsRouter);
router.use('/history', historyRouter);
router.use('/search', searchRouter);
router.use('/ai', aiRouter);
router.use('/translate', legacyTranslateRouter);
router.use('/translation', translationRouter);
router.use('/trips', tripsRouter);
router.use('/trip-companion', tripCompanionRouter);
router.use('/passport', passportRouter);
router.use('/reminders', remindersRouter);
router.use('/videos', videosRouter);
router.use('/listings', listingsRouter);
router.use('/trails', trailsRouter);
router.use('/telemetry', telemetryRouter);

export default router;

