import { errorMsg } from "@/utils/msg";
import { removeEmptyInObj } from "@/utils/common";

function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

const debounceErr = debounce((msg) => {
    errorMsg(msg);
}, 200);

const BASE_URL = "/api";
const DEFAULT_TIMEOUT = 60 * 1000;

function buildUrl(path, params) {
    const url = path.startsWith("http") ? path : BASE_URL + path;
    if (!params) return url;
    const cleaned = removeEmptyInObj(params);
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(cleaned)) {
        if (v !== undefined && v !== null && v !== "") {
            qs.append(k, String(v));
        }
    }
    const query = qs.toString();
    if (!query) return url;
    return url + (url.includes("?") ? "&" : "?") + query;
}

async function request(method, path, { params, body } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);
    try {
        const init = {
            method,
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
        };
        if (body !== undefined) {
            init.body = JSON.stringify(body);
        }
        const resp = await fetch(buildUrl(path, params), init);
        if (!resp.ok) {
            const err = new Error(`HTTP ${resp.status}`);
            err.code = `ERR_HTTP_${resp.status}`;
            throw err;
        }
        const data = await resp.json();
        if (data && data.code != 200) {
            debounceErr(data.msg);
        }
        return data;
    } catch (error) {
        debounceErr("server error: " + (error?.code || error?.name || "NETWORK"));
        throw error;
    } finally {
        clearTimeout(timer);
    }
}

const instance = {
    get(path, config = {}) {
        return request("GET", path, { params: config?.params });
    },
    post(path, body = {}) {
        return request("POST", path, { body });
    },
};

export default instance;
