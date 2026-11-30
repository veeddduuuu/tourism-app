import '../config';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { eq } from 'drizzle-orm';
import { db } from '../db';
import { recipes, traditionalFoods } from '../db/schema';
import { loadFoodsPack } from './packs';

/** Narrow development-data update. Only rows with an editorial source are eligible. */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing production database writes');
  const selected = loadFoodsPack().filter(row => row.recipeSource?.startsWith('https://'));
  if (selected.length === 0) throw new Error('No sourced recipes in content pack');
  const changes: {name:string; foodId:string; existingRecipeId:string|null; status:string; previous?: unknown}[] = [];
  for (const row of selected) {
    if (!row.ingredients?.length || !row.steps?.length || row.steps.some((step,i) => step.step_no !== i + 1 || !step.instruction.trim())) {
      throw new Error(`Incomplete recipe: ${row.name}`);
    }
    const food = await db.select({id:traditionalFoods.id}).from(traditionalFoods).where(eq(traditionalFoods.externalId,row.externalId)).limit(1);
    if (!food[0]) { changes.push({name:row.name,foodId:'',existingRecipeId:null,status:'food missing; skipped'}); continue; }
    const current = await db.select().from(recipes).where(eq(recipes.foodId,food[0].id)).limit(1);
    const status = current[0]
      ? current[0].source === row.recipeSource ? 'sourced recipe; refresh' : 'existing recipe; skipped'
      : 'ready to insert';
    changes.push({name:row.name,foodId:food[0].id,existingRecipeId:current[0]?.id??null,status,previous:current[0]??null});
  }
  console.log(JSON.stringify(changes.map(({previous, ...rest}) => rest),null,2));
  if (!process.argv.includes('--apply')) return;
  const backupPath = resolve(process.cwd(),`../../project-tracking/evidence/reviewed-recipe-preapply-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(backupPath,JSON.stringify({createdAt:new Date().toISOString(),changes},null,2));
  let inserted=0, refreshed=0;
  for (const row of selected) {
    const change = changes.find(item=>item.name===row.name);
    if (!change) continue;
    if (change.status==='ready to insert') {
      await db.insert(recipes).values({foodId:change.foodId,ingredients:row.ingredients,steps:row.steps,source:row.recipeSource});
      inserted++;
    } else if (change.status==='sourced recipe; refresh' && change.existingRecipeId) {
      await db.update(recipes).set({ingredients:row.ingredients,steps:row.steps,updatedAt:new Date()}).where(eq(recipes.id,change.existingRecipeId));
      refreshed++;
    }
  }
  console.log(`Inserted ${inserted} and refreshed ${refreshed} reviewed recipes; backup ${backupPath}`);
}
main().catch(err=>{console.error(err);process.exitCode=1});
