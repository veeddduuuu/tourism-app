import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import redis from '../db/redis';
import { getAuthUserId, requireAuth } from '../middleware/auth';
import { z } from 'zod';
import {
  conservation, projectHistory, workshop, workshopQuery, sessions,
  coordinates, incident, nearbyReports, reports, reviewed,
} from '../services/reviewed';

const router = Router();
router.post('/suraksha/reports', requireAuth, async (req,res,next) => {
  try {
    const input = incident.extend({ consent:z.literal(true) }).strict().parse(req.body);
    if (!redis || !(await reviewed('SURAKSHA_REPORTS_FILE', reports))) {
      res.status(503).json({error:'Report intake unavailable'});
      return;
    }
    const id = randomUUID();
    const report = { ...input, reporter:getAuthUserId(req), observedAt:new Date().toISOString() };
    const saved = await redis.set('suraksha:pending:'+id,JSON.stringify(report),'EX',21600).catch(()=>null);
    if (!saved) { res.status(503).json({error:'Report could not be queued'}); return; }
    res.status(202).json({id,status:'pending_review'});
  } catch (err) { next(err); }
});

router.post('/suraksha/nearby', async (req,res,next) => {
  try {
    res.set('Cache-Control','no-store');
    const point = coordinates.strict().parse(req.body);
    const rows = await reviewed('SURAKSHA_REPORTS_FILE',reports);
    if (!rows) { res.status(503).json({error:'Reviewed reports unavailable'}); return; }
    res.json({items:nearbyReports(rows, point, Date.now()),radiusM:500,windowHours:6,
      notice:'Reviewed community reports only. Coverage may be incomplete. No emergency dispatch.'});
  } catch (err) { next(err); }
});

router.get('/dharohar/:placeId', async (req,res,next) => {
  try {
    const id = conservation.shape.placeId.parse(req.params.placeId);
    const rows = await reviewed('DHAROHAR_PROJECTS_FILE',conservation);
    if (!rows) { res.status(503).json({error:'Reviewed projects unavailable'}); return; }
    const projects = projectHistory(rows,id);
    if (!projects.length) { res.status(404).json({error:'No approved project for this place'}); return; }
    res.json({placeId:id,projects});
  } catch (err) { next(err); }
});

router.get('/karigar/workshops', async (req,res,next) => {
  try {
    const query = workshopQuery.parse(req.query);
    const rows = await reviewed('KARIGAR_WORKSHOPS_FILE',workshop);
    if (!rows) { res.status(503).json({error:'Reviewed workshops unavailable'}); return; }
    res.json({items:sessions(rows,query,Date.now()),notice:'Confirm availability directly with the artisan.'});
  } catch (err) { next(err); }
});
export default router;
