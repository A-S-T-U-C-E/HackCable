const path = require('node:path');
const webpack = require('webpack')

module.exports = {
    entry: ["@babel/polyfill", `${path.resolve(__dirname, 'src')}/main.ts`],
    performance: {
        hints: false
    },
    output: {
        filename: 'bundle.js',
        path: path.resolve(__dirname, 'dist/src'),
        library: "hackcable",
        libraryTarget: "umd", // exposes and know when to use module.exports or exports.
        clean: true,
    },
    experiments: {
        html: true,
    },
    resolve: {
        extensions: ['.ts', '.js', '.json'],
        alias: {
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
                },
            },
            // ui.html is a fragment imported as a string, not a full page.
            {
                test: /\.html$/i,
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
            {
                test: /\.css$/i,
                use: ["style-loader", "css-loader"]
            }
        ]
    },
    plugins: [
        new webpack.ProvidePlugin({
            Buffer: ['buffer', 'Buffer'],
        })
    ]

};