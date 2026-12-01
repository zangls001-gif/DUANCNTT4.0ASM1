Bạn là chuyên gia phân tích hệ thống phần mềm, UI/UX Designer và Full-stack Developer.

Tôi đang xây dựng ứng dụng web có tên NoteFlow – Quản lý ghi chú cá nhân, phục vụ assignment môn CNTT 4.0 tại trường cao đẳng.

MỤC TIÊU:
Xây dựng một ứng dụng cá nhân cho phép người dùng tạo, lưu trữ, chỉnh sửa, phân loại, tìm kiếm và quản lý ghi chú. Có chức năng hỗ trợ bằng AI.

Trước khi lập trình, hãy phân tích và đề xuất:

1. Kiến trúc tổng thể của ứng dụng.
2. Danh sách các trang và giao diện cần có.
3. Các chức năng chính của từng trang.
4. Luồng thao tác của người dùng từ lúc mở ứng dụng đến lúc hoàn thành một công việc.
5. Cấu trúc dữ liệu của một ghi chú.
6. Cách lưu trữ dữ liệu lâu dài.
7. Những chức năng AI có thể tích hợp.
8. Các trường hợp lỗi và cách xử lý.

RÀNG BUỘC:
Đây là ứng dụng cá nhân, không cần hệ thống cộng tác nhiều người dùng, không cần thanh toán, không cần các tính năng mạng xã hội.

Ưu tiên dễ sử dụng, giao diện rõ ràng, các thao tác thực sự hoạt động.

Chưa viết code ở bước này. Hãy trình bày kiến trúc, sơ đồ chức năng và đề xuất thiết kế để tôi kiểm tra trước.
Hãy đóng vai Senior UI/UX Designer.

Thiết kế toàn bộ giao diện cho ứng dụng NoteFlow – Quản lý ghi chú cá nhân.

PHONG CÁCH:
Minimalist, Modern SaaS Dashboard, sạch sẽ, dễ đọc, chuyên nghiệp.

Màu nền trắng hoặc xám rất nhạt, màu nhấn xanh dương hoặc xanh tím, chữ dễ đọc, bo góc vừa phải, khoảng cách hợp lý.

Không sử dụng quá nhiều hiệu ứng hoặc gradient.

YÊU CẦU THIẾT KẾ:

1. Giao diện Dashboard:
Sidebar bên trái, thanh tìm kiếm phía trên,
khu vực thống kê và ghi chú gần đây.

2. Giao diện Tất cả ghi chú:
Hiển thị ghi chú theo dạng lưới hoặc danh sách,
có tìm kiếm, bộ lọc và sắp xếp.

3. Giao diện Tạo ghi chú:
Có trường tiêu đề, nội dung, danh mục,
Tags, nút lưu và trạng thái lưu.

4. Giao diện Chi tiết ghi chú:
Xem nội dung, chỉnh sửa, ghim, yêu thích,
lưu trữ và xóa.

5. Giao diện AI Assistant:
Một bảng công cụ hỗ trợ tóm tắt,
đề xuất tiêu đề, phân loại và trích xuất công việc.

6. Giao diện Thùng rác và Lưu trữ.

SIDEBAR GỒM:
Tổng quan, Tất cả ghi chú, Đã ghim,
Yêu thích, Lưu trữ, Thùng rác và Danh mục.

YÊU CẦU BỐ CỤC:
Desktop-first với độ rộng tham chiếu 1440px,
có khả năng responsive cho tablet và điện thoại.

Mỗi trang cần có tiêu đề, nút hành động chính,
trạng thái loading, empty state và thông báo
khi thao tác thành công hoặc thất bại.

Trước tiên hãy mô tả chi tiết wireframe của từng trang,
bố cục các thành phần, vị trí nút và hành vi khi nhấn.

Chưa lập trình cho đến khi hoàn thành bản thiết kế.
Bây giờ hãy bắt đầu lập trình ứng dụng NoteFlow
dựa trên kiến trúc và thiết kế giao diện đã thống nhất
ở các bước trước.

CÔNG NGHỆ:
React + TypeScript, CSS hoặc Tailwind CSS.
Ưu tiên cấu trúc component rõ ràng và dễ bảo trì.

XÂY DỰNG ĐẦY ĐỦ CÁC CHỨC NĂNG:

1. Dashboard hiển thị thống kê và các ghi chú gần đây.
2. Tạo ghi chú mới.
3. Xem chi tiết ghi chú.
4. Chỉnh sửa tiêu đề và nội dung ghi chú.
5. Xóa ghi chú vào thùng rác.
6. Khôi phục ghi chú từ thùng rác.
7. Ghim ghi chú quan trọng.
8. Đánh dấu yêu thích.
9. Phân loại theo danh mục và Tags.
10. Tìm kiếm theo tiêu đề, nội dung và Tags.
11. Lọc và sắp xếp theo ngày tạo,
    ngày chỉnh sửa và danh mục.
12. Lưu trữ và mở lại ghi chú.

LƯU TRỮ:
Sử dụng localStorage để lưu dữ liệu lâu dài trên
cùng trình duyệt, có cơ chế đọc và cập nhật dữ liệu
sau khi tải lại trang.

Xây dựng chức năng xuất và nhập dữ liệu JSON
để sao lưu.

Không được làm mất ghi chú khi chuyển trang hoặc refresh.

DỮ LIỆU:
Tạo sẵn 10 ghi chú mẫu có nội dung thực tế và có ý nghĩa,
liên quan đến học tập, công nghệ, lập trình,
kế hoạch và ý tưởng cá nhân.

Chỉ tạo dữ liệu mẫu một lần khi ứng dụng khởi tạo lần đầu;
cho phép người dùng chỉnh sửa hoặc xóa.

Không giả lập lịch sử sử dụng trong quá khứ.

YÊU CẦU QUAN TRỌNG:
Mọi nút bấm phải có chức năng thực tế.
Không tạo nút chỉ để trang trí.
Không dùng dữ liệu giả thay thế thao tác lưu thật.

Có thông báo khi lưu, xóa, khôi phục hoặc xảy ra lỗi.

Hãy triển khai đầy đủ và kiểm tra ứng dụng có thể chạy được.
Không xóa các chức năng đã hoàn thành khi thêm chức năng mới.
Hãy tích hợp Gemini AI vào ứng dụng NoteFlow hiện tại.

Không thay đổi cấu trúc giao diện và không làm mất
các chức năng ghi chú đã xây dựng.

TẠO KHU VỰC AI ASSISTANT gồm 4 chức năng:

1. Summarize:
Người dùng chọn một ghi chú và AI tạo bản tóm tắt nội dung.

2. Smart Title:
AI phân tích nội dung và đề xuất 3 tiêu đề phù hợp.

3. Smart Categorization:
AI đề xuất danh mục và tối đa 5 Tags dựa trên nội dung.

4. Extract Tasks:
AI trích xuất những công việc, hành động hoặc mục tiêu
xuất hiện trong ghi chú thành danh sách có thể đánh dấu hoàn thành.

CÁCH HOẠT ĐỘNG:
Người dùng chọn ghi chú, nhấn chức năng AI,
hệ thống gửi nội dung của ghi chú được chọn đến Gemini,
hiển thị kết quả và cho phép người dùng quyết định
áp dụng hoặc bỏ qua đề xuất.

Tuyệt đối không tự động ghi đè nội dung gốc.

KỸ THUẬT:
Sử dụng Gemini API qua server-side Node.js runtime
của Google AI Studio.

Sử dụng GEMINI_API_KEY trong hệ thống Secrets
hoặc cơ chế secret được AI Studio hỗ trợ.

Không đặt API key trong React frontend,
localStorage hoặc mã nguồn công khai.

XỬ LÝ LỖI:
Hiển thị loading, xử lý trường hợp mất kết nối,
lỗi API, nội dung rỗng và giới hạn yêu cầu.

Nếu AI không hoạt động thì các chức năng ghi chú cơ bản
vẫn phải chạy bình thường.

Hãy triển khai, kiểm tra từng chức năng AI
và giữ nguyên những phần ứng dụng đã hoàn thành.
Hãy đóng vai một Senior QA Engineer và kiểm thử
toàn bộ ứng dụng NoteFlow.

Không chỉ đọc code mà phải kiểm tra các thao tác
thực tế trên giao diện.

KIỂM THỬ THEO CÁC NHÓM:

1. Tạo ghi chú mới và lưu.
2. Đọc nội dung ghi chú.
3. Chỉnh sửa ghi chú đã có.
4. Xóa và khôi phục ghi chú.
5. Ghim và bỏ ghim.
6. Đánh dấu và bỏ đánh dấu yêu thích.
7. Tìm kiếm theo tiêu đề và nội dung.
8. Lọc theo danh mục và Tags.
9. Sắp xếp theo ngày tạo và ngày cập nhật.
10. Lưu trữ và mở lại ghi chú.
11. Xuất và nhập dữ liệu JSON.
12. Tải lại trang và kiểm tra dữ liệu có còn không.
13. Gọi các chức năng Gemini AI.
14. Kiểm tra lỗi API và trạng thái loading.
15. Kiểm tra giao diện trên màn hình máy tính và điện thoại.

ĐỐI VỚI MỖI CHỨC NĂNG:
Xác định đầu vào, thao tác, kết quả mong đợi
và kết quả thực tế.

Tìm lỗi và sửa trực tiếp trong code.

Kiểm tra không có nút chết, lỗi JavaScript nghiêm trọng,
lỗi lưu dữ liệu hoặc chức năng bị mất sau khi cập nhật.

Sau khi sửa, chạy lại build và kiểm thử những phần liên quan.

Cuối cùng xuất danh sách các chức năng đã kiểm tra
và những vấn đề còn tồn tại.
Hãy chuẩn bị tài liệu mô tả ứng dụng NoteFlow
để phục vụ assignment CNTT 4.0.

Tạo các nội dung sau dựa trên ứng dụng thực tế đã hoàn thành:

1. Giới thiệu mục tiêu và chức năng của ứng dụng.
2. Mô tả giao diện chính.
3. Mô tả từng giao diện chức năng.
4. Hướng dẫn vận hành từng chức năng theo từng bước nhấn.
5. Mô tả cấu trúc dữ liệu và phương thức lưu trữ.
6. Mô tả các chức năng AI và cách người dùng sử dụng chúng.
7. Sơ đồ luồng hoạt động của ứng dụng bằng Mermaid.
8. Danh sách các trường hợp kiểm thử và kết quả thực tế.
9. Hướng dẫn chụp ảnh minh chứng cho assignment.

LƯU Ý:
Chỉ mô tả những chức năng thực sự đã được triển khai.
Không tự nhận một chức năng đã hoàn thành nếu chưa kiểm tra.

Phân biệt rõ chức năng cơ bản và chức năng mở rộng bằng AI.
Hãy thiết kế bản phác thảo wireframe low-fidelity
cho ứng dụng NoteFlow – Quản lý ghi chú cá nhân.

Tạo 5 frame riêng biệt, kích thước desktop 1440 x 900 px:

1. Dashboard.
2. All Notes.
3. Note Editor.
4. AI Assistant.
5. Archive and Trash.

Mỗi frame cần thể hiện đầy đủ các khung chức năng,
thanh điều hướng, tiêu đề, các nút thao tác,
vùng nhập liệu, danh sách dữ liệu
và mối quan hệ giữa các thành phần.

Sử dụng wireframe grayscale, hình chữ nhật,
đường phân cách, nhãn văn bản,
không cần màu sắc hoặc hình ảnh trang trí.

Đồng thời tạo sơ đồ điều hướng mô tả các thao tác
từ Dashboard đến các trang chức năng,
và luồng tạo, lưu, chỉnh sửa, xóa, khôi phục ghi chú.

Không bổ sung các tính năng ngoài phạm vi
ứng dụng ghi chú cá nhân.
Hãy tạo 10 ghi chú mẫu có nội dung thực tế
cho ứng dụng NoteFlow.

Mỗi ghi chú phải có:
- Tiêu đề rõ ràng.
- Nội dung từ 3-6 câu.
- Danh mục phù hợp.
- Từ khóa Tags.
- Ngày tạo và ngày cập nhật thực tế.

Nội dung phải có ý nghĩa, có thể áp dụng
trong đời sống học tập và công việc.

Không tạo các nội dung giả như:
"Note 1", "Note 2", "Test data".

Cho phép chỉnh sửa toàn bộ ghi chú mẫu.
Chỉ tạo dữ liệu mẫu một lần.
Không tạo lịch sử sử dụng giả.