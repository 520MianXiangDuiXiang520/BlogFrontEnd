import axios from "axios";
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

const instance = axios.create({
    baseURL: "https://junebao.top/api",
    headers: { "Content-Type": "application/json" },
    withCredentials: true,
    timeout: 60 * 1000, // 请求超时秒数
});

// 添加请求拦截器
instance.interceptors.request.use(
    function (config) {
        // 在发送请求之前做些什么
        config.params = removeEmptyInObj(config.params);
        return config;
    },
    function (error) {
        // 对请求错误做些什么
        return Promise.reject(error);
    }
);

// 添加响应拦截器
instance.interceptors.response.use(
    function (response) {
        let appCode = response.data.code;
        if (appCode != 200) {
            debounceErr(response.data.msg);
        }

        return response.data;
    },
    function (error) {
        debounceErr("server error: " + error.code);
        return Promise.reject(error);
    }
);

export default instance;
