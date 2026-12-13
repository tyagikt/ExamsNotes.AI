import axios from "axios";
import { serverUrl } from "../App";
import { setAuthChecked, setUserData } from "../redux/userSlice";

export const getCurrentUser = async (dispatch) => {
  try {
    const result = await axios.get(serverUrl + "/api/user/currentuser", {
      withCredentials: true,
    });
    dispatch(setUserData(result.data));
    return result.data;
  } catch {
    dispatch(setUserData(null));
    return null;
  } finally {
    dispatch(setAuthChecked(true));
  }
};

export const generateNotes = async (payload) => {
  try {
    let requestBody = payload;
    if (payload?.file) {
      const formData = new FormData();
      formData.append("file", payload.file);
      formData.append("topic", payload.topic || "");
      formData.append("classLevel", payload.classLevel || "");
      formData.append("examType", payload.examType || "");
      formData.append("studyMaterial", payload.studyMaterial || "");
      formData.append("language", payload.language || "english");
      formData.append(
        "marksFormats",
        JSON.stringify(payload.marksFormats || ["2", "3", "5", "10", "15"])
      );
      formData.append("revisionMode", String(Boolean(payload.revisionMode)));
      formData.append("includeDiagram", String(Boolean(payload.includeDiagram)));
      formData.append("includeChart", String(Boolean(payload.includeChart)));
      requestBody = formData;
    }

    const result = await axios.post(
      serverUrl + "/api/notes/generate-notes",
      requestBody,
      { withCredentials: true }
    );
    return result.data;
  } catch (error) {
    const message =
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      "Failed to fetch notes from server";
    throw new Error(message);
  }
};

export const translateNotesContent = async ({ result, targetLanguage, topic = "" }) => {
  try {
    const response = await axios.post(
      serverUrl + "/api/notes/translate",
      { result, targetLanguage, topic },
      { withCredentials: true }
    );
    return response.data;
  } catch (error) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to translate answer";
    throw new Error(message);
  }
};

export const translateQuestion = async ({ text, targetLanguage, sourceLanguage = "auto" }) => {
  try {
    const response = await axios.post(
      serverUrl + "/api/notes/translate-text",
      { text, targetLanguage, sourceLanguage },
      { withCredentials: true }
    );
    return response.data;
  } catch (error) {
    const message =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to translate text";
    throw new Error(message);
  }
};

export const deleteNoteById = async (noteId) => {
  const response = await axios.delete(`${serverUrl}/api/notes/${noteId}`, {
    withCredentials: true,
  });
  return response.data;
};

export const getServiceStatus = async () => {
  try {
    const response = await axios.get(`${serverUrl}/api/status`);
    return response.data;
  } catch {
    return null;
  }
};

export const downloadPdf = async (result, topic = "") => {
  try {
    const response = await axios.post(
      serverUrl + "/api/pdf/generate-pdf",
      { result, topic },
      {
        responseType: "blob",
        withCredentials: true,
      }
    );

    const blob = new Blob([response.data], {
      type: "application/pdf",
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeName = topic
      ? `${topic.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf`
      : "ExamNotesAI.pdf";
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.URL.revokeObjectURL(url);
  } catch (error) {
    const message =
      error?.response?.data?.error || error?.message || "PDF download failed";
    throw new Error(message);
  }
};
