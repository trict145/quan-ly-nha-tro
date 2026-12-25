import { useStore } from '../store'
import { buildWorkbook } from '../lib/excel'
import { saveFile, today } from '../lib/util'
import { Icon } from './Icon'

export default function ExcelButton() {
  const { s, toast } = useStore()
  return <button className="btn-p min-h-[60px] w-full !text-lg" onClick={async () => {
    try { toast(await saveFile(`QuanLyNhaTro_${today()}.xlsx`, buildWorkbook(s), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')) }
    catch { toast('Chưa tạo được tệp Excel. Hãy thử lại.') }
  }}><Icon name="book" size={32} />Xuất Excel (.xlsx)</button>
}
