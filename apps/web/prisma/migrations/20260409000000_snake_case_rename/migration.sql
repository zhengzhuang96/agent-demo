-- RenameTable
ALTER TABLE "User" RENAME TO "users";
ALTER TABLE "Board" RENAME TO "boards";
ALTER TABLE "BoardMember" RENAME TO "board_members";
ALTER TABLE "Chat" RENAME TO "chats";
ALTER TABLE "Message" RENAME TO "messages";
ALTER TABLE "File" RENAME TO "files";
ALTER TABLE "Document" RENAME TO "documents";
ALTER TABLE "Task" RENAME TO "tasks";

-- RenameColumn: users
ALTER TABLE "users" RENAME COLUMN "createdAt" TO "created_at";

-- RenameColumn: boards
ALTER TABLE "boards" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "boards" RENAME COLUMN "updatedAt" TO "updated_at";

-- RenameColumn: board_members
ALTER TABLE "board_members" RENAME COLUMN "boardId" TO "board_id";
ALTER TABLE "board_members" RENAME COLUMN "userId" TO "user_id";

-- RenameColumn: chats
ALTER TABLE "chats" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "chats" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "chats" RENAME COLUMN "boardId" TO "board_id";
ALTER TABLE "chats" RENAME COLUMN "userId" TO "user_id";

-- RenameColumn: messages
ALTER TABLE "messages" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "messages" RENAME COLUMN "chatId" TO "chat_id";

-- RenameColumn: files
ALTER TABLE "files" RENAME COLUMN "mimeType" TO "mime_type";
ALTER TABLE "files" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "files" RENAME COLUMN "boardId" TO "board_id";

-- RenameColumn: documents
ALTER TABLE "documents" RENAME COLUMN "sourceType" TO "source_type";
ALTER TABLE "documents" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "documents" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "documents" RENAME COLUMN "boardId" TO "board_id";
ALTER TABLE "documents" RENAME COLUMN "fileId" TO "file_id";

-- RenameColumn: tasks
ALTER TABLE "tasks" RENAME COLUMN "createdAt" TO "created_at";
ALTER TABLE "tasks" RENAME COLUMN "updatedAt" TO "updated_at";
ALTER TABLE "tasks" RENAME COLUMN "boardId" TO "board_id";
ALTER TABLE "tasks" RENAME COLUMN "chatId" TO "chat_id";

-- RenameIndex
ALTER INDEX "User_pkey" RENAME TO "users_pkey";
ALTER INDEX "Board_pkey" RENAME TO "boards_pkey";
ALTER INDEX "BoardMember_pkey" RENAME TO "board_members_pkey";
ALTER INDEX "Chat_pkey" RENAME TO "chats_pkey";
ALTER INDEX "Message_pkey" RENAME TO "messages_pkey";
ALTER INDEX "File_pkey" RENAME TO "files_pkey";
ALTER INDEX "Document_pkey" RENAME TO "documents_pkey";
ALTER INDEX "Task_pkey" RENAME TO "tasks_pkey";

ALTER INDEX "User_email_key" RENAME TO "users_email_key";
ALTER INDEX "BoardMember_boardId_userId_key" RENAME TO "board_members_board_id_user_id_key";

-- RenameForeignKey
ALTER TABLE "board_members" RENAME CONSTRAINT "BoardMember_boardId_fkey" TO "board_members_board_id_fkey";
ALTER TABLE "board_members" RENAME CONSTRAINT "BoardMember_userId_fkey" TO "board_members_user_id_fkey";
ALTER TABLE "chats" RENAME CONSTRAINT "Chat_boardId_fkey" TO "chats_board_id_fkey";
ALTER TABLE "chats" RENAME CONSTRAINT "Chat_userId_fkey" TO "chats_user_id_fkey";
ALTER TABLE "messages" RENAME CONSTRAINT "Message_chatId_fkey" TO "messages_chat_id_fkey";
ALTER TABLE "files" RENAME CONSTRAINT "File_boardId_fkey" TO "files_board_id_fkey";
ALTER TABLE "documents" RENAME CONSTRAINT "Document_boardId_fkey" TO "documents_board_id_fkey";
ALTER TABLE "documents" RENAME CONSTRAINT "Document_fileId_fkey" TO "documents_file_id_fkey";
ALTER TABLE "tasks" RENAME CONSTRAINT "Task_boardId_fkey" TO "tasks_board_id_fkey";
ALTER TABLE "tasks" RENAME CONSTRAINT "Task_chatId_fkey" TO "tasks_chat_id_fkey";
