import { CATCH_ALL_IDS } from '../../lib/bar'
import { useBarStore } from '../../stores/useBarStore'

// 병의 재료를 고르는 <select> 안쪽 목록. 레시피에 없는 술은 위쪽에 따로 묶는다.
export default function IngredientOptions({ alcoholOnly = false }: { alcoholOnly?: boolean }) {
  const ingredients = useBarStore((s) => s.ingredients)
  const inventory = useBarStore((s) => s.inventory)
  const owned = new Set(inventory.map((i) => i.ingredient_id))
  const option = (i: (typeof ingredients)[number]) => (
    <option key={i.id} value={i.id}>{i.name_ko}{owned.has(i.id) ? ' (보유 중)' : ''}</option>
  )
  const recipe = ingredients.filter((i) => !CATCH_ALL_IDS.has(i.id)
    && (!alcoholOnly || i.type === 'spirit' || i.type === 'liqueur'))
  return (
    <>
      <optgroup label="레시피에 없는 술">{ingredients.filter((i) => CATCH_ALL_IDS.has(i.id)).map(option)}</optgroup>
      <optgroup label="칵테일 재료">{recipe.map(option)}</optgroup>
    </>
  )
}
