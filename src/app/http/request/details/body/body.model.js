import KeyValueModel from './../key-value/key-value.model.js'

export default class BodyModel extends KeyValueModel {

  static get defaults() {
    return {
      mode: { name: BodyModel.Modes[0], encoding: 'urlencoded' },
      raw: '',
    }
  }

  static get Modes() {
    return ['raw', 'keyValue']
  }

  get isKeyValue() {
    return this.mode.name == 'keyValue'
  }

  get actives() {
    return super.actives.filter( p => {
      if (p.value.mode == 'file') {
        return this.mode.encoding == 'multipart'
      } else {
        return true
      }
    })
  }

  get active() {
    if (this.isKeyValue) {
      return this.actives.length > 0
    } else {
      return this.raw.length > 0
    }
  }

  get isMultipart() {
    return (this.mode?.encoding ?? '') == 'multipart'
  }

  computedBody(multipart = () => {}) {
    return (async () => {
      if (this.active) {
        const body = await ({
          raw: () => {
            return this.raw
          },

          keyValue: async () => {
            return await {
              urlencoded: async () => {
                const data = this.actives.reduce( (data, {key, value}) => {
                  data.append(key, value.content)
                  return data
                }, new URLSearchParams())

                return data.toString()
              },

              multipart: async () => {
                return await multipart()
              },
            }[this.mode.encoding]()
          },
        }[this.mode.name])()

        return body
      } else {
        return null
      }
    })()
  }

  get forFetch() {
    return (async () => {
      return await this.computedBody(
        async () => {
          const form = this.actives.reduce( (data, {key, value}) => {
            if (value) {
              data[key] = Vue.toRaw(value)
            }

            return data
          }, { })

          return form
        }
      )
    })()
  }

  get text() {
    return (async () => {
      const body = await this.computedBody(
        async () => {
          const form = this.actives.reduce( (formData, {key, value}) => {
            let content = undefined

            if (value.mode == 'file' && value.content) {
              content = new File([value.content], value.filename, { type: value.type })
            } else {
              content = value.content ?? ''
            }

            formData.append(key, content)

            return formData
          }, new FormData())

          return (await new Response(form).text()).trim()
      })

      const result = {
        body,
      }

      if (this.active && this.mode.encoding == 'multipart') {
        result.boundary = body.split('\n')[0]?.trim()?.substring(2)
      }

      return result
    })()
  }

  constructor(props = {}) {
    super(props.pairs)

    props = {
      ...BodyModel.defaults,
      ...props,
    }

    this.mode = props.mode
    this.raw = props.raw
  }

  clear() {
    super.clear()

    this.mode = BodyModel.defaults.mode
    this.raw = BodyModel.defaults.raw
  }

  toJSON() {
    return {
      mode: this.mode,
      raw: this.raw,
      pairs: super.toJSON(),
    }
  }

}
