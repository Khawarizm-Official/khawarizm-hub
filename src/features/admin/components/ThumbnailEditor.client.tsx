'use client';

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import type { FieldDefinition } from '@/shared/schema';
import {
  THUMBNAIL_ACCEPT,
  THUMBNAIL_HEIGHT,
  THUMBNAIL_MAX_INPUT_BYTES,
  THUMBNAIL_MAX_STORED_BYTES,
  THUMBNAIL_WIDTH,
  SQUARE_SIZE,
  isSquareKey,
  isThumbnailKey,
  thumbnailPublicPath,
  type ImageAspect,
} from '@/shared/lib/thumbnails';
import { Icon } from '@/shared/ui/Icon';
import { setInputValue } from '../lib/native-input';
import { discardPendingThumbnail, registerPendingThumbnail } from '../lib/thumbnail-pending';

interface ThumbnailEditorProps {
  field: FieldDefinition;
  value: unknown;
  error?: string;
  hidden?: boolean;
  /** Used by the gallery editor to receive a cropped/pending/storage value. */
  onValueChange?: (value: string) => void;
  /** Gallery slots render their own item heading and omit the schema field label/input. */
  variant?: 'single' | 'gallery';
}

interface SourceImage {
  element: HTMLImageElement;
  url: string;
  width: number;
  height: number;
}

interface Offset {
  x: number;
  y: number;
}

const PREVIEW_WIDTH = 640;
const PREVIEW_HEIGHT = 360;
const SQUARE_PREVIEW_SIZE = 360;
const OUTPUT_QUALITIES = [0.84, 0.76, 0.68, 0.6];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function acceptedType(file: File): boolean {
  return ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type);
}

function drawCover(
  context: CanvasRenderingContext2D,
  source: SourceImage,
  zoom: number,
  offset: Offset,
  width: number,
  height: number,
  offsetScale = 1,
): void {
  const scale = Math.max(width / source.width, height / source.height) * zoom;
  const drawWidth = source.width * scale;
  const drawHeight = source.height * scale;
  const maxX = Math.max(0, (drawWidth - width) / 2);
  const maxY = Math.max(0, (drawHeight - height) / 2);
  const x = (width - drawWidth) / 2 + clamp(offset.x * offsetScale, -maxX, maxX);
  const y = (height - drawHeight) / 2 + clamp(offset.y * offsetScale, -maxY, maxY);
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#e8edf5';
  context.fillRect(0, 0, width, height);
  context.drawImage(source.element, x, y, drawWidth, drawHeight);
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
}

/** Optional opportunity image: file picker, clipboard paste, drag/drop, crop and compression. */
export function ThumbnailEditor({
  field,
  value,
  error,
  hidden,
  onValueChange,
  variant = 'single',
}: ThumbnailEditorProps) {
  const initialKey = typeof value === 'string' && isThumbnailKey(value) ? value : '';
  const [storedValue, setStoredValue] = useState(initialKey);
  const [savedKey, setSavedKey] = useState(initialKey);
  const [aspect, setAspect] = useState<ImageAspect>(isSquareKey(initialKey) ? '1:1' : '16:9');
  const [source, setSource] = useState<SourceImage | null>(null);
  const [preparedUrl, setPreparedUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const sentValue = useRef(storedValue);
  const reportedValue = useRef(storedValue);
  const onValueChangeRef = useRef(onValueChange);
  const dragRef = useRef<{
    pointerX: number;
    pointerY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const square = aspect === '1:1';
  const previewWidth = square ? SQUARE_PREVIEW_SIZE : PREVIEW_WIDTH;
  const previewHeight = square ? SQUARE_PREVIEW_SIZE : PREVIEW_HEIGHT;
  const outputWidth = square ? SQUARE_SIZE : THUMBNAIL_WIDTH;
  const outputHeight = square ? SQUARE_SIZE : THUMBNAIL_HEIGHT;

  useEffect(() => {
    const element = hiddenRef.current;
    if (!element || sentValue.current === storedValue) return;
    sentValue.current = storedValue;
    setInputValue(element, storedValue);
  }, [storedValue]);

  useEffect(() => {
    onValueChangeRef.current = onValueChange;
  }, [onValueChange]);

  useEffect(() => {
    if (reportedValue.current === storedValue) return;
    reportedValue.current = storedValue;
    onValueChangeRef.current?.(storedValue);
  }, [storedValue]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    drawCover(context, source, zoom, offset, previewWidth, previewHeight);
  }, [source, zoom, offset, previewWidth, previewHeight]);

  useEffect(
    () => () => {
      if (source?.url) URL.revokeObjectURL(source.url);
      if (preparedUrl) URL.revokeObjectURL(preparedUrl);
    },
    [source, preparedUrl],
  );

  function invalidatePrepared() {
    if (storedValue.startsWith('pending:')) {
      discardPendingThumbnail(storedValue.slice('pending:'.length));
    }
    // Make Save fail clearly if the user selected/edited an image but forgot to prepare it.
    setStoredValue(`unprepared:${field.key}:${crypto.randomUUID()}`);
    setPreparedUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return '';
    });
  }

  async function loadFile(file: File) {
    setMessage('');
    if (!acceptedType(file)) {
      setMessage('الصيغ المدعومة: JPG وPNG وWebP وGIF.');
      return;
    }
    if (!file.size || file.size > THUMBNAIL_MAX_INPUT_BYTES) {
      setMessage('الصورة لازم تكون أصغر من 8 ميجابايت.');
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setSource((previous) => {
        if (previous?.url) URL.revokeObjectURL(previous.url);
        return { element: image, url, width: image.naturalWidth, height: image.naturalHeight };
      });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      invalidatePrepared();
      setMessage('ظبط القص، وبعدين دوس «قص وتحسين».');
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setMessage('الصورة دي مش متقراية. جرّب ملف تاني.');
    };
    image.src = url;
  }

  function editExistingImage() {
    if (!savedKey) return;
    setMessage('');
    const image = new Image();
    image.onload = () => {
      setSource({
        element: image,
        url: '',
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      invalidatePrepared();
      setMessage('ظبط القص، وبعدين دوس «قص وتحسين».');
    };
    image.onerror = () => setMessage('مقدرناش نفتح الصورة الحالية. جرّب رفعها من جديد.');
    image.src = thumbnailPublicPath(savedKey);
  }

  async function prepareImage() {
    if (!source) return;
    setWorking(true);
    setMessage('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('canvas');
      drawCover(
        context,
        source,
        zoom,
        offset,
        outputWidth,
        outputHeight,
        outputWidth / previewWidth,
      );
      let blob: Blob | null = null;
      for (const quality of OUTPUT_QUALITIES) {
        blob = await canvasBlob(canvas, quality);
        if (blob && blob.size <= THUMBNAIL_MAX_STORED_BYTES) break;
      }
      if (!blob) throw new Error('image');
      if (blob.size > THUMBNAIL_MAX_STORED_BYTES) {
        setMessage('الصورة لسه كبيرة. قرّبها أكتر أو استخدم صورة أخف.');
        return;
      }
      if (preparedUrl) URL.revokeObjectURL(preparedUrl);
      const nextUrl = URL.createObjectURL(blob);
      setPreparedUrl(nextUrl);
      const token = crypto.randomUUID();
      registerPendingThumbnail(token, blob, savedKey, aspect);
      setStoredValue('pending:' + token);
      setMessage('الصورة جاهزة. اضغط «حفظ» لبدء الرفع ومتابعة نسبة التقدم.');
    } catch {
      setMessage('مقدرناش نحضّر الصورة. جرّب تاني.');
    } finally {
      setWorking(false);
    }
  }

  function removeImage() {
    if (storedValue.startsWith('pending:')) {
      discardPendingThumbnail(storedValue.slice('pending:'.length));
    }
    if (preparedUrl) URL.revokeObjectURL(preparedUrl);
    setPreparedUrl('');
    setSource((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return null;
    });
    setSavedKey('');
    setStoredValue('');
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setMessage('الصورة اتشالت. هيترجع الغلاف حسب نوع الفرصة.');
  }

  function onPaste(event: ClipboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
      return;
    }
    const item = Array.from(event.clipboardData.items).find((entry) =>
      entry.type.startsWith('image/'),
    );
    const file = item?.getAsFile();
    if (!file) return;
    event.preventDefault();
    void loadFile(file);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) void loadFile(file);
  }

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset({
      x: drag.offsetX + event.clientX - drag.pointerX,
      y: drag.offsetY + event.clientY - drag.pointerY,
    });
  }

  function onPointerUp(event: PointerEvent<HTMLCanvasElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
      event.preventDefault();
      fileRef.current?.click();
    }
  }

  const id = 'f-' + field.key;
  const isGallery = variant === 'gallery';
  return (
    <div
      className={
        'field field--full thumbnail-editor' + (isGallery ? ' thumbnail-editor--gallery' : '')
      }
      data-f={field.key}
      hidden={hidden}
    >
      {isGallery ? null : (
        <span className="label" id={id + '-label'}>
          {field.label}
        </span>
      )}
      {isGallery ? null : (
        <input ref={hiddenRef} type="hidden" name={field.key} value={storedValue} readOnly />
      )}
      <input
        ref={fileRef}
        className="visually-hidden"
        type="file"
        accept={THUMBNAIL_ACCEPT}
        tabIndex={-1}
        aria-label={isGallery ? 'اختر صورة إضافية' : 'اختر صورة'}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void loadFile(file);
          event.target.value = '';
        }}
      />

      {isGallery ? (
        <div className="thumbnail-editor__aspects" role="group" aria-label="نسبة الصورة">
          {(['16:9', '1:1'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={'chip chip--sm' + (aspect === value ? ' is-active' : '')}
              aria-pressed={aspect === value}
              onClick={() => {
                if (aspect === value) return;
                setAspect(value);
                if (source || preparedUrl || savedKey) invalidatePrepared();
              }}
            >
              {value === '16:9' ? '١٦:٩' : '١:١'}
            </button>
          ))}
        </div>
      ) : null}

      <div
        className={'thumbnail-editor__drop' + (square ? ' thumbnail-editor__drop--square' : '')}
        role="button"
        tabIndex={0}
        aria-label={isGallery ? 'اختر صورة إضافية أو الصق صورة' : 'اختر صورة أو الصق صورة'}
        onClick={() => fileRef.current?.click()}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
      >
        {preparedUrl ? (
          // The blob preview is local and intentionally bypasses Next's image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preparedUrl} alt="معاينة صورة الفرصة" />
        ) : source ? (
          <canvas
            ref={canvasRef}
            width={previewWidth}
            height={previewHeight}
            aria-label="معاينة القص"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        ) : savedKey ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumbnailPublicPath(savedKey)} alt="صورة الفرصة الحالية" />
        ) : (
          <div className="thumbnail-editor__empty">
            <span className="icon-tile icon-tile--sm sketch">
              <Icon name="plus" size={22} />
            </span>
            <strong>ضيف صورة</strong>
            <span>اضغط للاختيار أو الصق صورة بـ Ctrl + V</span>
          </div>
        )}
      </div>

      {source ? (
        <div className="thumbnail-editor__tools">
          <label>
            <span>التكبير</span>
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(event) => {
                setZoom(Number(event.target.value));
                invalidatePrepared();
              }}
            />
          </label>
          <div className="cluster">
            <button
              type="button"
              className="btn btn--light btn--sm"
              disabled={working}
              onClick={() => void prepareImage()}
            >
              {working ? 'بنحضّر...' : 'قص وتحسين'}
            </button>
            <button type="button" className="btn btn--light btn--sm" onClick={removeImage}>
              <Icon name="trash" size={16} /> إزالة
            </button>
          </div>
        </div>
      ) : (
        <div className="cluster between thumbnail-editor__actions">
          <button
            type="button"
            className="btn btn--light btn--sm"
            onClick={() => fileRef.current?.click()}
          >
            اختيار صورة
          </button>
          {savedKey ? (
            <>
              <button type="button" className="btn btn--light btn--sm" onClick={editExistingImage}>
                <Icon name="edit" size={16} /> تعديل القص
              </button>
              <button type="button" className="btn btn--light btn--sm" onClick={removeImage}>
                <Icon name="trash" size={16} /> إزالة الصورة
              </button>
            </>
          ) : null}
        </div>
      )}

      <small className={message ? 'hint hint--warn' : 'hint'}>
        {message || (isGallery ? null : field.hint) || 'JPG أو PNG أو WebP، أقصى حجم 8 ميجابايت.'}
      </small>
      {error ? (
        <small className="err" data-err role="alert">
          {error}
        </small>
      ) : null}
    </div>
  );
}
