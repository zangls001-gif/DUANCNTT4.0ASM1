import { Archive, ArchiveRestore, ArrowLeft, RotateCcw, Trash2 } from 'lucide-react';
import type { Note } from '../types/note';
import { formatDateVi } from '../utils/storage';

interface ArchiveTrashViewProps {
  mode: 'archive' | 'trash';
  notes: Note[];
  searchQuery: string;
  canGoBack: boolean;
  backLabel?: string;
  onBack: () => void;
  onOpenNote: (noteId: string) => void;
  onUnarchiveNote: (noteId: string) => void;
  onTrashNote: (noteId: string) => void;
  onRestoreFromTrash: (noteId: string) => void;
  onRequestDeleteForever: (noteId: string) => void;
  onRequestEmptyTrash: () => void;
}

export function ArchiveTrashView({
  mode,
  notes,
  searchQuery,
  canGoBack,
  backLabel,
  onBack,
  onOpenNote,
  onUnarchiveNote,
  onTrashNote,
  onRestoreFromTrash,
  onRequestDeleteForever,
  onRequestEmptyTrash,
}: ArchiveTrashViewProps) {
  const isArchive = mode === 'archive';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                title={backLabel || 'Quay lại trang trước'}
                aria-label={backLabel || 'Quay lại trang trước'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {isArchive ? 'Ghi chú đã lưu trữ' : 'Thùng rác'}
            </h2>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {isArchive
              ? 'Các ghi chú tạm thời ẩn khỏi danh sách chính. Bạn có thể xem lại hoặc mở lại bất kỳ lúc nào.'
              : 'Các ghi chú đã xóa. Bạn có thể khôi phục về danh sách hoạt động hoặc xóa vĩnh viễn.'}
          </p>
        </div>

        {!isArchive && notes.length > 0 && (
          <button
            type="button"
            onClick={onRequestEmptyTrash}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Dọn sạch thùng rác</span>
          </button>
        )}
      </div>

      {notes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          {isArchive ? (
            <Archive className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          ) : (
            <Trash2 className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          )}
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            {searchQuery.trim()
              ? 'Không tìm thấy ghi chú phù hợp'
              : isArchive
                ? 'Kho lưu trữ đang trống'
                : 'Thùng rác đang trống'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            {searchQuery.trim()
              ? 'Thử xóa từ khóa tìm kiếm để xem toàn bộ danh sách.'
              : isArchive
                ? 'Khi bạn lưu trữ ghi chú cũ hoặc đã hoàn thành, chúng sẽ xuất hiện tại đây.'
                : 'Các ghi chú bị xóa sẽ được giữ tại đây cho đến khi bạn khôi phục hoặc xóa vĩnh viễn.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200">
            {notes.map((note) => (
              <div
                key={note.id}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  {isArchive ? (
                    <button
                      type="button"
                      onClick={() => onOpenNote(note.id)}
                      className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {note.title}
                    </button>
                  ) : (
                    <p className="truncate text-sm font-semibold text-slate-900">{note.title}</p>
                  )}
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {note.content || '(Ghi chú chưa có nội dung)'}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    <span className="font-medium text-slate-600">{note.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">Cập nhật {formatDateVi(note.updatedAt)}</span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {isArchive ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onUnarchiveNote(note.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mở lại</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTrashNote(note.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:border-red-200 hover:bg-red-50 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onRestoreFromTrash(note.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Khôi phục</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteForever(note.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa vĩnh viễn</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
