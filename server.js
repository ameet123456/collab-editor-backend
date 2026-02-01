const express = require("express");
const { createServer } = require("http");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3000;

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

// In-memory document store
const documents = {}; 
// structure:
// documents[docId] = {
//   content: "",
//   users: { socketId: name },
//   saveTimer: null
// };

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // JOIN DOCUMENT
  socket.on("joinDocument", ({ docId, name }) => {
    if (!docId || !name) return;

    // create document if not exists
    if (!documents[docId]) {
      documents[docId] = {
        content: "",
        users: {},
        saveTimer: null,
      };
    }

    const roomName = `doc-${docId}`;

    socket.join(roomName);
    documents[docId].users[socket.id] = name;

    // send current document ONLY to this user
    socket.emit("documentState", {
      content: documents[docId].content,
    });
io.to(roomName).emit("online-users", {
  users: Object.values(documents[docId].users),
});

    console.log(`${name} joined document ${docId}`);
  });

  // TEXT CHANGE
  socket.on("text-change", ({ docId, content }) => {
    const doc = documents[docId];
    if (!doc) return;

    // update document content
    doc.content = content;
const editorName = doc.users[socket.id];
    // broadcast change to others in the same document
    socket.to(`doc-${docId}`).emit("receive-change", {
      content,
      editedBy: editorName,
    });

    // AUTOSAVE (debounced per document)
    if (doc.saveTimer) {
      clearTimeout(doc.saveTimer);
    }

    doc.saveTimer = setTimeout(() => {
      console.log(`📁 Auto-saved document ${docId}`);
      // later → save to DB here
    }, 1000);
  });
  socket.on("typing", ({ docId, name }) => {
  socket.to(`doc-${docId}`).emit("user-typing", { name });
});

socket.on("stop-typing", ({ docId, name }) => {
  socket.to(`doc-${docId}`).emit("user-stop-typing", { name });
});

  // DISCONNECT
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);

    // remove user from any document they were part of
    for (const docId in documents) {
      const doc = documents[docId];
      if (doc.users[socket.id]) {
        delete doc.users[socket.id];

        // optional cleanup
        if (Object.keys(doc.users).length === 0) {
          clearTimeout(doc.saveTimer);
          delete documents[docId];
          console.log(`🗑️ Document ${docId} deleted (no users left)`);
        }
        break;
      }
    }
  });

  
});

httpServer.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});
