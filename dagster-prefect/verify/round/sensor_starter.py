def tick(files, cursor):
    # files:   the names that the inbox lists now, in order of the names
    # cursor:  the text that the last saved tick returned, or '' at the first tick
    # return:  (requests, cursor)
    #          requests  the runs to ask for, each as (file, run_key)
    #          cursor    the text to save when the tick ends
    raise NotImplementedError
