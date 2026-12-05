import type {
  TranslationMemoryEntry,
  WaterTreatmentTranslationTerm,
} from '../types/imageTranslation';
import type { WaterTreatmentCategoryId } from '../types/recognition';

const STORAGE_TRANSLATION_DICT_KEY = 'vutech_water_translation_dictionary_v3';
const STORAGE_TRANSLATION_MEMORY_KEY = 'vutech_water_translation_memory_v3';

/**
 * MỤC V: TỪ ĐIỂN DỊCH THUẬT CHUYÊN NGÀNH XỬ LÝ NƯỚC (WATER TREATMENT TRANSLATION DICTIONARY)
 * Bao gồm toàn bộ thuật ngữ bắt buộc theo quy chuẩn VUTECH và các thuật ngữ kỹ thuật thường gặp trên tem nhãn/bản vẽ.
 */
export const INITIAL_WATER_TREATMENT_TRANSLATION_DICTIONARY: WaterTreatmentTranslationTerm[] = [
  // Màng lọc RO / UF / NF
  {
    id: 'term-01',
    chineseSimplified: '反渗透膜',
    chineseTraditional: '反滲透膜',
    vietnamese: 'Màng lọc RO',
    shortVietnamese: 'Màng RO',
    categoryId: '01_ro_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-02',
    chineseSimplified: '超滤膜',
    chineseTraditional: '超濾膜',
    vietnamese: 'Màng siêu lọc UF',
    shortVietnamese: 'Màng UF',
    categoryId: '02_uf_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-03',
    chineseSimplified: '纳滤膜',
    chineseTraditional: '納濾膜',
    vietnamese: 'Màng lọc Nano NF',
    shortVietnamese: 'Màng NF',
    categoryId: '02_uf_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Hạt nhựa trao đổi ion
  {
    id: 'term-04',
    chineseSimplified: '离子交换树脂',
    chineseTraditional: '離子交換樹脂',
    vietnamese: 'Hạt nhựa trao đổi ion',
    shortVietnamese: 'Hạt nhựa ion',
    categoryId: '03_ion_resin',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-05',
    chineseSimplified: '阳离子交换树脂',
    chineseTraditional: '陽離子交換樹脂',
    vietnamese: 'Hạt nhựa trao đổi ion Cation',
    shortVietnamese: 'Hạt nhựa Cation',
    categoryId: '03_ion_resin',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-06',
    chineseSimplified: '阴离子交换树脂',
    chineseTraditional: '陰離子交換樹脂',
    vietnamese: 'Hạt nhựa trao đổi ion Anion',
    shortVietnamese: 'Hạt nhựa Anion',
    categoryId: '03_ion_resin',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-07',
    chineseSimplified: '混床树脂',
    chineseTraditional: '混床樹脂',
    vietnamese: 'Hạt nhựa trao đổi ion Mixed Bed',
    shortVietnamese: 'Hạt nhựa Mixed Bed',
    categoryId: '03_ion_resin',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Cột lọc, vỏ màng, van, bơm, đồng hồ
  {
    id: 'term-08',
    chineseSimplified: '玻璃钢罐',
    chineseTraditional: '玻璃鋼罐',
    vietnamese: 'Cột composite FRP',
    shortVietnamese: 'Cột lọc FRP',
    categoryId: '05_vessels_tanks',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-09',
    chineseSimplified: '膜壳',
    chineseTraditional: '膜殼',
    vietnamese: 'Vỏ màng lọc',
    shortVietnamese: 'Vỏ màng',
    categoryId: '07_membrane_housings',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-10',
    chineseSimplified: '控制阀',
    chineseTraditional: '控制閥',
    vietnamese: 'Van điều khiển',
    shortVietnamese: 'Van điều khiển',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-11',
    chineseSimplified: '自动控制阀',
    chineseTraditional: '自動控制閥',
    vietnamese: 'Van điều khiển tự động',
    shortVietnamese: 'Van tự động',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-12',
    chineseSimplified: '软化阀',
    chineseTraditional: '軟化閥',
    vietnamese: 'Van làm mềm',
    shortVietnamese: 'Van làm mềm',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-13',
    chineseSimplified: '过滤阀',
    chineseTraditional: '過濾閥',
    vietnamese: 'Van lọc',
    shortVietnamese: 'Van lọc',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-14',
    chineseSimplified: '电磁阀',
    chineseTraditional: '電磁閥',
    vietnamese: 'Van điện từ',
    shortVietnamese: 'Van điện từ',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-15',
    chineseSimplified: '高压泵',
    chineseTraditional: '高壓泵',
    vietnamese: 'Bơm cao áp',
    shortVietnamese: 'Bơm cao áp',
    categoryId: '09_auxiliary_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-16',
    chineseSimplified: '计量泵',
    chineseTraditional: '計量泵',
    vietnamese: 'Bơm định lượng',
    shortVietnamese: 'Bơm định lượng',
    categoryId: '09_auxiliary_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-17',
    chineseSimplified: '压力表',
    chineseTraditional: '壓力表',
    vietnamese: 'Đồng hồ áp suất',
    shortVietnamese: 'Đồng hồ áp',
    categoryId: '09_auxiliary_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-18',
    chineseSimplified: '流量计',
    chineseTraditional: '流量計',
    vietnamese: 'Đồng hồ lưu lượng',
    shortVietnamese: 'Lưu lượng kế',
    categoryId: '09_auxiliary_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Các cổng kết nối (Ports)
  {
    id: 'term-19',
    chineseSimplified: '进水口',
    chineseTraditional: '進水口',
    vietnamese: 'Cổng nước vào',
    shortVietnamese: 'Cổng vào',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-20',
    chineseSimplified: '出水口',
    chineseTraditional: '出水口',
    vietnamese: 'Cổng nước ra',
    shortVietnamese: 'Cổng ra',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-21',
    chineseSimplified: '排污口',
    chineseTraditional: '排污口',
    vietnamese: 'Cổng xả thải',
    shortVietnamese: 'Cổng xả',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-22',
    chineseSimplified: '浓水口',
    chineseTraditional: '濃水口',
    vietnamese: 'Cổng nước cô đặc',
    shortVietnamese: 'Cổng nước thải RO',
    categoryId: '01_ro_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-23',
    chineseSimplified: '产水口',
    chineseTraditional: '產水口',
    vietnamese: 'Cổng nước thành phẩm',
    shortVietnamese: 'Cổng nước sạch',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Thông số vận hành
  {
    id: 'term-24',
    chineseSimplified: '工作压力',
    chineseTraditional: '工作壓力',
    vietnamese: 'Áp suất làm việc',
    shortVietnamese: 'Áp làm việc',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-25',
    chineseSimplified: '最大压力',
    chineseTraditional: '最大壓力',
    vietnamese: 'Áp suất tối đa',
    shortVietnamese: 'Áp tối đa',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-26',
    chineseSimplified: '工作温度',
    chineseTraditional: '工作溫度',
    vietnamese: 'Nhiệt độ làm việc',
    shortVietnamese: 'Nhiệt độ',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-27',
    chineseSimplified: '额定流量',
    chineseTraditional: '額定流量',
    vietnamese: 'Lưu lượng định mức',
    shortVietnamese: 'Lưu lượng',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-28',
    chineseSimplified: '产水量',
    chineseTraditional: '產水量',
    vietnamese: 'Lưu lượng nước thành phẩm',
    shortVietnamese: 'Công suất lọc',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-29',
    chineseSimplified: '脱盐率',
    chineseTraditional: '脫鹽率',
    vietnamese: 'Tỷ lệ loại bỏ muối',
    shortVietnamese: 'Khử muối',
    categoryId: '01_ro_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-30',
    chineseSimplified: '回收率',
    chineseTraditional: '回收率',
    vietnamese: 'Tỷ lệ thu hồi',
    shortVietnamese: 'Tỷ lệ thu hồi',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-31',
    chineseSimplified: '过滤精度',
    chineseTraditional: '過濾精度',
    vietnamese: 'Độ chính xác lọc',
    shortVietnamese: 'Cấp lọc',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-32',
    chineseSimplified: '膜面积',
    chineseTraditional: '膜面積',
    vietnamese: 'Diện tích màng',
    shortVietnamese: 'Diện tích màng',
    categoryId: '01_ro_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-33',
    chineseSimplified: '外形尺寸',
    chineseTraditional: '外形尺寸',
    vietnamese: 'Kích thước tổng thể',
    shortVietnamese: 'Kích thước',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-34',
    chineseSimplified: '安装尺寸',
    chineseTraditional: '安裝尺寸',
    vietnamese: 'Kích thước lắp đặt',
    shortVietnamese: 'KT lắp đặt',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-35',
    chineseSimplified: '产品型号',
    chineseTraditional: '產品型號',
    vietnamese: 'Model sản phẩm',
    shortVietnamese: 'Model',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-36',
    chineseSimplified: '产品名称',
    chineseTraditional: '產品名稱',
    vietnamese: 'Tên sản phẩm',
    shortVietnamese: 'Tên SP',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-37',
    chineseSimplified: '技术参数',
    chineseTraditional: '技術參數',
    vietnamese: 'Thông số kỹ thuật',
    shortVietnamese: 'Thông số KT',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-38',
    chineseSimplified: '产品特点',
    chineseTraditional: '產品特點',
    vietnamese: 'Đặc điểm sản phẩm',
    shortVietnamese: 'Đặc điểm',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-39',
    chineseSimplified: '工作原理',
    chineseTraditional: '工作原理',
    vietnamese: 'Nguyên lý hoạt động',
    shortVietnamese: 'Nguyên lý',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-40',
    chineseSimplified: '安装说明',
    chineseTraditional: '安裝說明',
    vietnamese: 'Hướng dẫn lắp đặt',
    shortVietnamese: 'HD lắp đặt',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-41',
    chineseSimplified: '使用说明',
    chineseTraditional: '使用說明',
    vietnamese: 'Hướng dẫn sử dụng',
    shortVietnamese: 'HD sử dụng',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-42',
    chineseSimplified: '注意事项',
    chineseTraditional: '注意事項',
    vietnamese: 'Lưu ý',
    shortVietnamese: 'Lưu ý',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Chu trình van và xử lý nước
  {
    id: 'term-43',
    chineseSimplified: '反洗',
    chineseTraditional: '反洗',
    vietnamese: 'Rửa ngược',
    shortVietnamese: 'Rửa ngược',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-44',
    chineseSimplified: '正洗',
    chineseTraditional: '正洗',
    vietnamese: 'Rửa xuôi',
    shortVietnamese: 'Rửa xuôi',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-45',
    chineseSimplified: '再生',
    chineseTraditional: '再生',
    vietnamese: 'Hoàn nguyên',
    shortVietnamese: 'Hoàn nguyên',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-46',
    chineseSimplified: '吸盐',
    chineseTraditional: '吸鹽',
    vietnamese: 'Hút nước muối',
    shortVietnamese: 'Hút muối',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-47',
    chineseSimplified: '盐箱',
    chineseTraditional: '鹽箱',
    vietnamese: 'Thùng muối',
    shortVietnamese: 'Bồn muối',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-48',
    chineseSimplified: '软化水',
    chineseTraditional: '軟化水',
    vietnamese: 'Nước làm mềm',
    shortVietnamese: 'Nước mềm',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-49',
    chineseSimplified: '纯水',
    chineseTraditional: '純水',
    vietnamese: 'Nước tinh khiết',
    shortVietnamese: 'Nước RO',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-50',
    chineseSimplified: '超纯水',
    chineseTraditional: '超純水',
    vietnamese: 'Nước siêu tinh khiết',
    shortVietnamese: 'Nước UPW/EDI',
    categoryId: '08_edi_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-51',
    chineseSimplified: '原水',
    chineseTraditional: '原水',
    vietnamese: 'Nước nguồn',
    shortVietnamese: 'Nước thô',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-52',
    chineseSimplified: '电导率',
    chineseTraditional: '電導率',
    vietnamese: 'Độ dẫn điện',
    shortVietnamese: 'Độ dẫn điện',
    categoryId: '09_auxiliary_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-53',
    chineseSimplified: '电阻率',
    chineseTraditional: '電阻率',
    vietnamese: 'Điện trở suất',
    shortVietnamese: 'Điện trở suất',
    categoryId: '08_edi_equipment',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-54',
    chineseSimplified: '浊度',
    chineseTraditional: '濁度',
    vietnamese: 'Độ đục',
    shortVietnamese: 'Độ đục',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Vật liệu lọc & cấu tạo
  {
    id: 'term-55',
    chineseSimplified: '活性炭',
    chineseTraditional: '活性炭',
    vietnamese: 'Than hoạt tính',
    shortVietnamese: 'Than hoạt tính',
    categoryId: '04_filter_media',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-56',
    chineseSimplified: '石英砂',
    chineseTraditional: '石英砂',
    vietnamese: 'Cát thạch anh',
    shortVietnamese: 'Cát thạch anh',
    categoryId: '04_filter_media',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-57',
    chineseSimplified: '不锈钢',
    chineseTraditional: '不鏽鋼',
    vietnamese: 'Thép không gỉ (Inox)',
    shortVietnamese: 'Inox',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-58',
    chineseSimplified: '聚丙烯',
    chineseTraditional: '聚丙烯',
    vietnamese: 'Polypropylene (PP)',
    shortVietnamese: 'Nhựa PP',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-59',
    chineseSimplified: '聚偏氟乙烯',
    chineseTraditional: '聚偏氟乙烯',
    vietnamese: 'PVDF',
    shortVietnamese: 'PVDF',
    categoryId: '02_uf_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-60',
    chineseSimplified: '聚丙烯腈',
    chineseTraditional: '聚丙烯腈',
    vietnamese: 'PAN',
    shortVietnamese: 'PAN',
    categoryId: '02_uf_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-61',
    chineseSimplified: '聚醚砜',
    chineseTraditional: '聚醚碸',
    vietnamese: 'PES',
    shortVietnamese: 'PES',
    categoryId: '02_uf_membrane',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  // Các thuật ngữ mở rộng thực tế từ bảng thông số van RUNXIN & thiết bị ngành nước
  {
    id: 'term-62',
    chineseSimplified: '再生方式',
    chineseTraditional: '再生方式',
    vietnamese: 'Kiểu hoàn nguyên',
    shortVietnamese: 'Kiểu hoàn nguyên',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-63',
    chineseSimplified: '软化/时间型',
    chineseTraditional: '軟化/時間型',
    vietnamese: 'Làm mềm / Theo thời gian',
    shortVietnamese: 'Làm mềm (Thời gian)',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-64',
    chineseSimplified: '软化/流量型',
    chineseTraditional: '軟化/流量型',
    vietnamese: 'Làm mềm / Theo lưu lượng',
    shortVietnamese: 'Làm mềm (Lưu lượng)',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-65',
    chineseSimplified: '安装方式',
    chineseTraditional: '安裝方式',
    vietnamese: 'Kiểu lắp đặt',
    shortVietnamese: 'Kiểu lắp',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-66',
    chineseSimplified: '顶装',
    chineseTraditional: '頂裝',
    vietnamese: 'Lắp đỉnh cột (Top Mount)',
    shortVietnamese: 'Lắp đỉnh',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-67',
    chineseSimplified: '带485通讯',
    chineseTraditional: '帶485通訊',
    vietnamese: 'Tích hợp truyền thông RS-485',
    shortVietnamese: 'Có RS-485',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-68',
    chineseSimplified: '进/出口',
    chineseTraditional: '進/出口',
    vietnamese: 'Cổng Vào/Ra',
    shortVietnamese: 'Cổng Vào/Ra',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-69',
    chineseSimplified: '排水口',
    chineseTraditional: '排水口',
    vietnamese: 'Cổng xả nước',
    shortVietnamese: 'Cổng xả',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-70',
    chineseSimplified: '吸盐口',
    chineseTraditional: '吸鹽口',
    vietnamese: 'Cổng hút muối',
    shortVietnamese: 'Cổng muối',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-71',
    chineseSimplified: '罐体基座口',
    chineseTraditional: '罐體基座口',
    vietnamese: 'Ren cổ bồn lọc',
    shortVietnamese: 'Cổ bồn',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-72',
    chineseSimplified: '中心管',
    chineseTraditional: '中心管',
    vietnamese: 'Ống trung tâm',
    shortVietnamese: 'Ống tâm',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-73',
    chineseSimplified: '适配罐体',
    chineseTraditional: '適配罐體',
    vietnamese: 'Kích thước cột lọc tương thích',
    shortVietnamese: 'Cột lọc phù hợp',
    categoryId: '06_control_valves',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-74',
    chineseSimplified: '吨/小时',
    chineseTraditional: '噸/小時',
    vietnamese: 'm³/giờ (tấn/giờ)',
    shortVietnamese: 'm³/h',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
  {
    id: 'term-75',
    chineseSimplified: '型号',
    chineseTraditional: '型號',
    vietnamese: 'Model',
    shortVietnamese: 'Model',
    categoryId: 'all',
    isBuiltIn: true,
    updatedAt: '2026-01-01',
  },
];

export const INITIAL_TRANSLATION_MEMORY: TranslationMemoryEntry[] = [
  {
    id: 'tm-init-01',
    sourceChinese: '产品型号：64502(F65P1)',
    targetVietnamese: 'Model sản phẩm: 64502(F65P1)',
    categoryId: '06_control_valves',
    brand: 'RUNXIN',
    context: 'Bảng thông số van làm mềm tự động Runxin',
    dataSource: 'ADMIN_DICTIONARY',
    confirmedBy: 'VUTECH Technical Team',
    confirmedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  },
  {
    id: 'tm-init-02',
    sourceChinese: '再生方式：软化/时间型',
    targetVietnamese: 'Kiểu hoàn nguyên: Làm mềm / Theo thời gian',
    categoryId: '06_control_valves',
    brand: 'RUNXIN',
    context: 'Bảng thông số van làm mềm tự động Runxin',
    dataSource: 'ADMIN_DICTIONARY',
    confirmedBy: 'VUTECH Technical Team',
    confirmedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  },
  {
    id: 'tm-init-03',
    sourceChinese: '安装方式：顶装 带485通讯',
    targetVietnamese: 'Kiểu lắp đặt: Lắp đỉnh cột (Tích hợp RS-485)',
    categoryId: '06_control_valves',
    brand: 'RUNXIN',
    context: 'Bảng thông số van làm mềm tự động Runxin',
    dataSource: 'ADMIN_DICTIONARY',
    confirmedBy: 'VUTECH Technical Team',
    confirmedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  },
  {
    id: 'tm-init-04',
    sourceChinese: '产水量：2吨/小时',
    targetVietnamese: 'Lưu lượng nước thành phẩm: 2 m³/giờ',
    categoryId: '06_control_valves',
    brand: 'RUNXIN',
    context: 'Bảng thông số van làm mềm tự động Runxin',
    dataSource: 'ADMIN_DICTIONARY',
    confirmedBy: 'VUTECH Technical Team',
    confirmedAt: '2026-01-01T00:00:00.000Z',
    version: 1,
  },
];

export function loadTranslationDictionary(): WaterTreatmentTranslationTerm[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_TRANSLATION_DICT_KEY);
    if (!raw) return INITIAL_WATER_TREATMENT_TRANSLATION_DICTIONARY;
    const parsed = JSON.parse(raw) as WaterTreatmentTranslationTerm[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_WATER_TREATMENT_TRANSLATION_DICTIONARY;
    }
    return parsed;
  } catch {
    return INITIAL_WATER_TREATMENT_TRANSLATION_DICTIONARY;
  }
}

export function saveTranslationDictionary(terms: WaterTreatmentTranslationTerm[]): void {
  try {
    window.localStorage.setItem(STORAGE_TRANSLATION_DICT_KEY, JSON.stringify(terms));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTranslationMemory(): TranslationMemoryEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_TRANSLATION_MEMORY_KEY);
    if (!raw) return INITIAL_TRANSLATION_MEMORY;
    const parsed = JSON.parse(raw) as TranslationMemoryEntry[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return INITIAL_TRANSLATION_MEMORY;
    }
    return parsed;
  } catch {
    return INITIAL_TRANSLATION_MEMORY;
  }
}

export function saveTranslationMemory(entries: TranslationMemoryEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_TRANSLATION_MEMORY_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Lưu một bản dịch đã được người dùng xác nhận (confirmed = true) vào Translation Memory chính thức.
 * Tuyệt đối không lưu bản dịch chưa xác nhận vào bộ nhớ chính thức.
 */
export function recordConfirmedTranslationToMemory(params: {
  sourceChinese: string;
  targetVietnamese: string;
  categoryId: WaterTreatmentCategoryId | 'all';
  brand?: string;
  context?: string;
}): TranslationMemoryEntry[] {
  const cleanSrc = params.sourceChinese.trim();
  const cleanDst = params.targetVietnamese.trim();
  if (!cleanSrc || !cleanDst || !containsChineseCharacters(cleanSrc)) {
    return loadTranslationMemory();
  }

  const current = loadTranslationMemory();
  const existingIdx = current.findIndex(
    (e) =>
      e.sourceChinese.trim() === cleanSrc &&
      (e.categoryId === params.categoryId || e.categoryId === 'all')
  );

  const now = new Date().toISOString();
  let updated: TranslationMemoryEntry[];

  if (existingIdx >= 0) {
    const prev = current[existingIdx];
    const nextEntry: TranslationMemoryEntry = {
      ...prev,
      targetVietnamese: cleanDst,
      brand: params.brand || prev.brand,
      context: params.context || prev.context,
      dataSource: 'USER_CONFIRMED',
      confirmedBy: 'Quản trị viên VUTECH',
      confirmedAt: now,
      version: prev.version + 1,
    };
    updated = [...current];
    updated[existingIdx] = nextEntry;
  } else {
    const newEntry: TranslationMemoryEntry = {
      id: `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceChinese: cleanSrc,
      targetVietnamese: cleanDst,
      categoryId: params.categoryId,
      brand: params.brand,
      context: params.context || 'Xác nhận trực tiếp trên Image Translation Editor',
      dataSource: 'USER_CONFIRMED',
      confirmedBy: 'Quản trị viên VUTECH',
      confirmedAt: now,
      version: 1,
    };
    updated = [newEntry, ...current];
  }

  saveTranslationMemory(updated);
  return updated;
}

/**
 * Kiểm tra chuỗi có chứa ký tự chữ Hán (giản thể hoặc phồn thể) hay không.
 */
export function containsChineseCharacters(text: string): boolean {
  if (!text) return false;
  return /[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/.test(text);
}

/**
 * Phân biệt chữ Trung giản thể và phồn thể dựa trên tập ký tự đặc trưng ngành nước
 */
export function detectChineseScriptVariant(text: string): 'zh-Hans' | 'zh-Hant' {
  const traditionalMarkers = /[滲濾納離陽陰鋼殼閥電壓額產脫面積號數點說進鹽軟純電導濁鏽碸噸時帶適體]/;
  return traditionalMarkers.test(text) ? 'zh-Hant' : 'zh-Hans';
}

/**
 * Tra cứu Translation Memory & Từ điển chuyên ngành có bảo toàn thông số kỹ thuật, mã model và đơn vị đo (Mục V, VI, XV)
 */
export function translateWithWaterTreatmentDictionaryAndMemory(params: {
  sourceText: string;
  categoryId?: WaterTreatmentCategoryId;
  brand?: string;
  dictionary?: WaterTreatmentTranslationTerm[];
  memory?: TranslationMemoryEntry[];
}): {
  translatedText: string;
  shortSuggestion?: string;
  source: 'tm-matched' | 'dictionary-matched' | 'untranslated';
  confidence: number;
} {
  const raw = params.sourceText.trim();
  if (!raw || !containsChineseCharacters(raw)) {
    return {
      translatedText: raw,
      source: 'untranslated',
      confidence: 1,
    };
  }

  const dict = params.dictionary ?? loadTranslationDictionary();
  const mem = params.memory ?? loadTranslationMemory();
  const cat = params.categoryId || 'all';

  // 1. Ưu tiên khớp chính xác trong Translation Memory đã xác nhận (Mục XV)
  const exactTm = mem.find(
    (m) =>
      m.sourceChinese.trim() === raw &&
      (m.categoryId === cat || m.categoryId === 'all' || !cat)
  ) || mem.find((m) => m.sourceChinese.trim() === raw);

  if (exactTm) {
    return {
      translatedText: exactTm.targetVietnamese,
      source: 'tm-matched',
      confidence: 0.99,
    };
  }

  // 2. Xử lý cấu trúc cặp "Nhãn tiếng Trung : Giá trị kỹ thuật / Model" (VD: "工作压力：0.15–0.6 MPa", "产品型号: 64502(F65P1)")
  const colonSplit = raw.match(/^([^:：]+)\s*[:：]\s*(.+)$/);
  if (colonSplit) {
    const labelPart = colonSplit[1].trim();
    const valuePart = colonSplit[2].trim();

    const translatedLabel = replaceChineseTermsInSegment(labelPart, cat, dict, false);
    const translatedValue = replaceChineseTermsInSegment(valuePart, cat, dict, false);
    const shortLabel = replaceChineseTermsInSegment(labelPart, cat, dict, true);
    const shortValue = replaceChineseTermsInSegment(valuePart, cat, dict, true);

    const combined = `${translatedLabel}: ${translatedValue}`;
    const shortCombined = `${shortLabel}: ${shortValue}`;
    const hasResolvedAllChinese = !containsChineseCharacters(combined);

    return {
      translatedText: combined,
      shortSuggestion: shortCombined !== combined ? shortCombined : undefined,
      source: hasResolvedAllChinese ? 'dictionary-matched' : 'untranslated',
      confidence: hasResolvedAllChinese ? 0.95 : 0.72,
    };
  }

  // 3. Thay thế theo cụm từ dài nhất trước trong Từ điển chuyên ngành
  const translated = replaceChineseTermsInSegment(raw, cat, dict, false);
  const shortVer = replaceChineseTermsInSegment(raw, cat, dict, true);
  const changed = translated !== raw;

  return {
    translatedText: translated,
    shortSuggestion: shortVer !== translated ? shortVer : undefined,
    source: changed ? 'dictionary-matched' : 'untranslated',
    confidence: !containsChineseCharacters(translated) ? 0.94 : changed ? 0.78 : 0.4,
  };
}

function replaceChineseTermsInSegment(
  segment: string,
  categoryId: WaterTreatmentCategoryId | 'all',
  dictionary: WaterTreatmentTranslationTerm[],
  preferShort: boolean
): string {
  // Sắp xếp ưu tiên đúng nhóm sản phẩm trước, sau đó theo độ dài chữ Trung giảm dần để khớp cụm từ dài trước
  const sorted = [...dictionary].sort((a, b) => {
    const aCatMatch = a.categoryId === categoryId ? 1 : 0;
    const bCatMatch = b.categoryId === categoryId ? 1 : 0;
    if (bCatMatch !== aCatMatch) return bCatMatch - aCatMatch;
    return b.chineseSimplified.length - a.chineseSimplified.length;
  });

  let result = segment;

  // Chuẩn hóa đơn vị đặc thù như "2吨/小时" -> "2 m³/giờ" mà vẫn giữ nguyên số 2
  result = result.replace(/(\d+(?:\.\d+)?)\s*(?:吨\/小时|吨\/h|T\/h)/gi, '$1 m³/giờ');

  for (const term of sorted) {
    const replacement =
      preferShort && term.shortVietnamese ? term.shortVietnamese : term.vietnamese;
    if (term.chineseSimplified && result.includes(term.chineseSimplified)) {
      result = result.split(term.chineseSimplified).join(replacement);
    }
    if (term.chineseTraditional && result.includes(term.chineseTraditional)) {
      result = result.split(term.chineseTraditional).join(replacement);
    }
  }

  // Chuẩn hóa dấu hai chấm tiếng Trung sang dấu hai chấm chuẩn
  result = result.replace(/：/g, ': ').replace(/\s+/g, ' ').trim();
  return result;
}

/**
 * Xuất từ điển ra định dạng CSV (có BOM UTF-8 để mở trực tiếp bằng Microsoft Excel không lỗi font)
 */
export function exportDictionaryToCsv(terms: WaterTreatmentTranslationTerm[]): string {
  const header = ['Chinese_Simplified', 'Chinese_Traditional', 'Vietnamese', 'Short_Vietnamese', 'Category_ID', 'Notes'];
  const rows = terms.map((t) =>
    [
      t.chineseSimplified,
      t.chineseTraditional || '',
      t.vietnamese,
      t.shortVietnamese || '',
      t.categoryId,
      t.notes || '',
    ]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(',')
  );
  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}

/**
 * Nhập từ điển từ file CSV hoặc TSV (copy từ Excel)
 */
export function parseDictionaryFromCsvOrTsv(
  rawContent: string,
  existingTerms: WaterTreatmentTranslationTerm[]
): WaterTreatmentTranslationTerm[] {
  const lines = rawContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return existingTerms;

  const nextList = [...existingTerms];
  const now = new Date().toISOString().slice(0, 10);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Bỏ qua dòng tiêu đề
    if (i === 0 && /chinese|tiếng trung|simplified/i.test(line)) continue;

    const delimiter = line.includes('\t') ? '\t' : ',';
    const cols = line
      .split(delimiter)
      .map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());

    if (cols.length < 2) continue;
    const zhSimp = cols[0];
    const hasTradCol = cols.length >= 3 && containsChineseCharacters(cols[1]);
    const zhTrad = hasTradCol ? cols[1] : undefined;
    const viFull = hasTradCol ? cols[2] : cols[1];
    const viShort = hasTradCol ? cols[3] : cols[2];
    const catRaw = (hasTradCol ? cols[4] : cols[3]) as WaterTreatmentCategoryId | 'all' | undefined;

    if (!zhSimp || !viFull) continue;

    const existingIdx = nextList.findIndex((t) => t.chineseSimplified === zhSimp);
    if (existingIdx >= 0) {
      nextList[existingIdx] = {
        ...nextList[existingIdx],
        chineseTraditional: zhTrad || nextList[existingIdx].chineseTraditional,
        vietnamese: viFull,
        shortVietnamese: viShort || nextList[existingIdx].shortVietnamese,
        categoryId: catRaw || nextList[existingIdx].categoryId,
        updatedAt: now,
      };
    } else {
      nextList.unshift({
        id: `term-custom-${Date.now()}-${i}`,
        chineseSimplified: zhSimp,
        chineseTraditional: zhTrad,
        vietnamese: viFull,
        shortVietnamese: viShort,
        categoryId: catRaw || 'all',
        isBuiltIn: false,
        updatedAt: now,
      });
    }
  }

  saveTranslationDictionary(nextList);
  return nextList;
}
