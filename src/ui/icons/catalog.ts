// SPDX-License-Identifier: GPL-2.0-or-later
// チートシートで使えるアイコンの一覧。ぜんぶ同梱（外のサイトから読まない）。
// 絵は Lucide（ISC License, https://lucide.dev）。THIRD_PARTY_LICENSES.md を見てね。

import {
  Undo2, Redo2, Copy, ClipboardPaste, Scissors, Save, Trash2, Search, Check, X,
  Pencil, Brush, Eraser, PenTool, Paintbrush, Pipette, PaintBucket, Highlighter, Lasso, WandSparkles, Palette, Type,
  Hand, ZoomIn, ZoomOut, Maximize, RotateCw, RotateCcw, FlipHorizontal2, Move, Crop, Eye, EyeOff, Grid3x3,
  Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Mic, Film, Camera, Image,
  ArrowLeft, ArrowRight, ArrowUp, ArrowDown, House, CornerDownLeft, ChevronsUp, ChevronsDown,
  File, FilePlus, FolderOpen, Download, Printer, Settings,
  Layers, Layers2, SquareStack, Merge, Plus, Minus,
  Star, Heart, Sparkles, Moon, Sun, Lock, Keyboard, Command, Smile, Flag,
  MessageCircle, Upload, Unlock, Info, Calendar,
} from 'lucide'

/** Lucide の絵の形（['path', { d: ... }] の並び） */
export type IconNode = [string, Record<string, string | number>][]

export const ICON_CATEGORIES: Record<string, Record<string, IconNode>> = {
  edit: { Undo2, Redo2, Copy, ClipboardPaste, Scissors, Save, Trash2, Search, Check, X } as Record<string, IconNode>,
  draw: { Pencil, Brush, Eraser, PenTool, Paintbrush, Pipette, PaintBucket, Highlighter, Lasso, WandSparkles, Palette, Type } as Record<string, IconNode>,
  view: { Hand, ZoomIn, ZoomOut, Maximize, RotateCw, RotateCcw, FlipHorizontal2, Move, Crop, Eye, EyeOff, Grid3x3 } as Record<string, IconNode>,
  media: { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Mic, Film, Camera, Image } as Record<string, IconNode>,
  nav: { ArrowLeft, ArrowRight, ArrowUp, ArrowDown, House, CornerDownLeft, ChevronsUp, ChevronsDown } as Record<string, IconNode>,
  file: { File, FilePlus, FolderOpen, Download, Printer, Settings } as Record<string, IconNode>,
  layer: { Layers, Layers2, SquareStack, Merge, Plus, Minus } as Record<string, IconNode>,
  mark: { Star, Heart, Sparkles, Moon, Sun, Lock, Keyboard, Command, Smile, Flag } as Record<string, IconNode>,
}

/** 名前 → 絵（チートシート用） */
export const ICONS: Record<string, IconNode> = Object.assign({}, ...Object.values(ICON_CATEGORIES))

/** 画面の部品で使う絵（チートシートの一覧には出さない） */
export const UI_ICONS: Record<string, IconNode> = {
  MessageCircle, Upload, Unlock, Info, Calendar, Keyboard, Download, Moon, Sun, Heart, Printer, Undo2, Lock, Search,
} as Record<string, IconNode>

export function isIconName(n: unknown): n is string {
  return typeof n === 'string' && Object.prototype.hasOwnProperty.call(ICONS, n)
}

/** ショートカットのなかまから、おすすめのアイコン */
export const SUGGEST: Record<string, string> = {
  undo: 'Undo2', redo: 'Redo2', copy: 'Copy', paste: 'ClipboardPaste', cut: 'Scissors', save: 'Save', saveAs: 'Save',
  find: 'Search', zoomIn: 'ZoomIn', zoomOut: 'ZoomOut', print: 'Printer', new: 'FilePlus', open: 'FolderOpen',
  close: 'X', quit: 'X', screenshot: 'Camera', bold: 'Type', reload: 'RotateCw', selectAll: 'Check', lockScreen: 'Lock',
}
