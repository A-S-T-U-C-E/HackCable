const path = require('node:path');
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
    // The page is the entry: webpack injects the scripts it references.
    // html-webpack-plugin and html-loader still depend on unpatched html-minifier-terser.
    entry: path.resolve(__dirname, 'web/index.html'),
    experiments: {
        html: true,
    },
    performance: {
        hints: false
    },
    devServer: {
        client: {
            overlay: true,
        },
        compress: true,
        port: 9000,
    },

    output: {
        filename: 'bundle.js',
        htmlFilename: 'index.html',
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
            'draw2d-types': false,
        },
    },
    module: {
        rules: [
            { // TS loader
                test: /\.(js|ts)$/,
                exclude: /node_modules/,
                use: {
                    loader: 'babel-loader'
                }
            },
            // ui.html is imported from src/main.ts as a fragment string.
            {
                test: /[\\/]src[\\/]ui[\\/]ui\.html$/i,
                type: "html",
                parser: { as: "template" },
                generator: { extract: false },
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