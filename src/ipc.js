const { app, shell, ipcMain } = require('electron')

function registerHttp() {
  ipcMain.handle('http', async (_, { url, isMultipart, ...options }) => {

    if (options.body && isMultipart) {

      const contentTypeKey = Object.keys(options.headers).find( k => k.toLowerCase() == 'content-type' )
      if (contentTypeKey) {
        delete options.headers[contentTypeKey]
      } else {
        // force user to explicit multipart/form-data in UI
        options.headers['content-type'] = null
      }

      const form = Object.keys(options.body).reduce( (formData, key) => {
        const value = options.body[key]
        let content = undefined

        if (value.mode == 'file') {
          content = new File([value.content], value.filename, { type: value.type })
        } else {
          content = value.content ?? ''
        }

        formData.append(key, content)

        return formData
      }, new FormData())

      options.body = form
    }

    try {
      const response = await fetch(url, options)

      const blob = await response.blob().then( blob => blob.arrayBuffer() )

      return {
        options,
        url: response.url,
        code: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers),
        redirected: response.redirected,
        blob,
      }
    } catch(error) {
      extras = Object.keys(error.cause).reduce( (result, key) => {
        result[key] = error.cause[key]

        return result
      }, {})

      return {
        error: {
          extras,
          message: error.cause.message,
        }
      }
    }

  })
}

function registerApp() {

  ipcMain.handle('app', (_) => {
    const version = app.getVersion()

    return {
      version,
      repoUrl: 'https://github.com/thecodingjames/peek'
    }
  })

}

function registerOpenBrowser() {

  ipcMain.handle('openBrowser', (_, url) => {
    shell.openExternal(url)
  })

}

module.exports = function() {
  registerHttp()
  registerApp()
  registerOpenBrowser()
}
