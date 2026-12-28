/** Chữ của hộp thoại dùng chung. Ngôn ngữ chưa có ở đây thì dùng tiếng Anh. */
const LABELS = {
  vi: {
    close: 'Đóng', previous: 'Trước', next: 'Sau', image: 'Ảnh', area: 'Diện tích', capacity: 'Sức chứa', view: 'Hướng nhìn',
    hours: 'Giờ mở cửa', book: 'Đặt phòng', contact: 'Liên hệ', perNight: '/ đêm', perMonth: '/ tháng',
    noForm: 'Biểu mẫu chưa được cấu hình cho tour này.', people: 'người', openLink: 'Mở trong thẻ mới',
  },
  en: {
    close: 'Close', previous: 'Previous', next: 'Next', image: 'Image', area: 'Area', capacity: 'Capacity', view: 'View',
    hours: 'Opening hours', book: 'Book now', contact: 'Contact', perNight: '/ night', perMonth: '/ month',
    noForm: 'The form has not been set up for this tour.', people: 'guests', openLink: 'Open in a new tab',
  },
}
export type Labels = (typeof LABELS)['en']
export const labels = (locale: string): Labels => (locale.startsWith('vi') ? LABELS.vi : LABELS.en)
