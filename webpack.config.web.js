const path = require('node:path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const webpack = require('webpack');

/**
 * Base des URL des assets (JS/CSS).
 * Défaut `./` : fonctionne sous `/plugins/hackcable/` (eBlockly) et en standalone.
 * GitHub Pages projet : `WEB_PUBLIC_PATH=/NomDuDepot/`.
 */
const webPublicPath =
    process.env.WEB_PUBLIC_PATH != null && process.env.WEB_PUBLIC_PATH !== ''
        ? process.env.WEB_PUBLIC_PATH
        : './';

module.exports = {
    entry: ["@babel/polyfill", `${path.resolve(__dirname, 'web')}/index.ts`],
    performance: {
        hints: false
    },
    devServer: {
        client: {
            overlay: true,
        },
        compress: true,
        port: 9000,
        // Same-origin compile (avoid CORS when DEFAULT_COMPILE_URL is rewritten to /api/compile).
        proxy: [
            {
                context: [
                    "/api/compile",
                    "/api/core",
                    "/api/board",
                    "/api/lib",
                    "/health",
                ],
                target: "https://compile.libreduc.cc",
                changeOrigin: true,
                secure: true,
            },
        ],
    },

    output: {
        filename: 'bundle.js',
        path: path.resolve(__dirname, 'dist/web'),
        clean: true,
        publicPath: webPublicPath,
    },
    resolve: {
        extensions: ['.ts', '.js', '.json', '.css'],
        fallback: {
            buffer: require.resolve('buffer/'),
        },
        // jQuery 4's package "module" entry points to dist-module/*.js. Webpack then passes the
        // ESM namespace to ProvidePlugin / draw2d's bundled contextMenu, so `$` is not the
        // jQuery function and `$.support` is undefined → "Cannot set properties of undefined
        // (setting 'htmlMenuitem')". The UMD dist file exports the function directly.
        alias: {
            jquery: path.resolve(__dirname, 'node_modules/jquery/dist/jquery.js'),
            // Pin le build dist (évite un graphe webpack obsolète sur le src lié en file:)
            librecircuit: path.resolve(__dirname, 'node_modules/librecircuit/dist/index.js'),
            'draw2d-types': false,
        },
    },
    module: {
        rules: [
            { // TS loader (transpile local file: librecircuit as well)
                test: /\.(js|ts)$/,
                exclude: /node_modules[\\/](?!librecircuit)/,
                use: {
                    loader: 'babel-loader'
                }
            },
            {
                test: /\.html$/i,
                loader: "html-loader",
            },
            {
                test: /\.styl$/,
                use: [
                    "style-loader",
                    "css-loader",
                    {
                        loader: "stylus-loader",
                        options: {
                            webpackImporter: false,
                        },
                    },
                ],
            },
            { // CSS auto injection
                test: /\.css$/i,
                use: ["style-loader", "css-loader"]
            }
        ]
    },
    plugins: [
        new HtmlWebpackPlugin({ // Auto-inject JS into HTML + copy HTML
            template: "./web/index.html",
            filename: "./index.html"
        }),
        new CopyWebpackPlugin({ // Copy Assets
            patterns: [
                {
                    from: './web/assets',
                    to: 'assets'
                }
            ]
        }),
        new webpack.ProvidePlugin({
            Buffer: ['buffer', 'Buffer'],
            "$": "jquery",
            "jQuery": "jquery",
            "window.jQuery": "jquery"
        })
    ],
};