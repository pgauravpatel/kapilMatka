import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import './RichTextEditor.css';

const emojis = ['😀', '🙂', '😂', '😍', '🙏', '👍', '🎉', '🔥', '❤️', '🤔', '👏', '✨'];

const editorExtensions = [
  StarterKit.configure({
    blockquote: false,
    bulletList: false,
    code: false,
    codeBlock: false,
    dropcursor: false,
    gapcursor: false,
    heading: false,
    horizontalRule: false,
    link: false,
    listItem: false,
    listKeymap: false,
    orderedList: false,
    strike: false,
    trailingNode: false,
    underline: false
  }),
  Underline,
  CharacterCount.configure({ limit: 2000, textCounter: (text) => Array.from(text).length }),
  Placeholder.configure({ placeholder: 'Share your thoughts with the community...' })
];

export default function RichTextEditor({ content, onChange, invalid = false }) {
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const editor = useEditor({
    extensions: editorExtensions,
    content,
    editorProps: {
      attributes: {
        'aria-label': 'Post content',
        class: 'rich-text-editor__content'
      }
    },
    onUpdate: ({ editor: currentEditor }) => {
      const plainText = currentEditor.getText({ blockSeparator: '\n' }).replace(/\n+$/, '');
      onChange(currentEditor.getHTML(), plainText);
    }
  });

  if (!editor) return null;

  const characterCount = Array.from(editor.getText({ blockSeparator: '\n' }).replace(/\n+$/, '')).length;
  const toolbarButton = (label, active, onClick, icon) => (
    <button
      aria-label={label}
      aria-pressed={active}
      className={`rich-text-editor__tool${active ? ' is-active' : ''}`}
      onClick={onClick}
      type="button"
    >
      {icon}
    </button>
  );

  return (
    <div className={`rich-text-editor${invalid ? ' is-invalid' : ''}`}>
      <div aria-label="Text formatting" className="rich-text-editor__toolbar" role="toolbar">
        {toolbarButton('Bold', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <b>B</b>)}
        {toolbarButton('Italic', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <i>I</i>)}
        {toolbarButton('Underline', editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <u>U</u>)}
        <div className="rich-text-editor__emoji-wrap">
          {toolbarButton('Insert emoji', emojiPickerOpen, () => setEmojiPickerOpen(!emojiPickerOpen), '☺')}
          {emojiPickerOpen && (
            <div aria-label="Choose an emoji" className="rich-text-editor__emoji-picker" role="group">
              {emojis.map((emoji) => (
                <button
                  aria-label={`Insert ${emoji}`}
                  key={emoji}
                  onClick={() => {
                    editor.chain().focus().insertContent(emoji).run();
                    setEmojiPickerOpen(false);
                  }}
                  type="button"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <EditorContent editor={editor} />
      <div aria-live="polite" className={`rich-text-editor__counter${characterCount > 2000 ? ' is-over-limit' : ''}`}>
        {characterCount.toLocaleString()} / 2,000
      </div>
    </div>
  );
}
